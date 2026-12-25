// Run with: node tests/round-pending-the-banner-says-what-it-is-first.browser.cjs
//
// Worker 14, round 12943. Measured before this round with the probe kept outside the tree, /downloads/probe-next-component.cjs:
// the offline banner is one 192-character, 29-word paragraph at 14px/600 - 3.24 lines on the desktop page and 5.24 on the phone -
// with one weight and one colour for four sentences, so "You're offline.", the only part that is a state, reads exactly like the
// sentence about YouTube needing a connection.
//
// The repair splits that paragraph at the sentence boundary it already has, in all three languages: the lead is the app's own first
// sentence at 15px/700, the detail is the rest of the same sentence at 13px/500. No word is added, removed or rewritten - this test
// puts the two halves back together and compares against the sentence the banner carried before, and it does the same for Hindi.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
const ORIGINAL = "You're offline. Your library and settings stay on this device. Device files and saved offline copies can play without internet. YouTube, streaming links and online downloads need a connection.";

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  try {
    const b = fs.readFileSync(path.join(root, p));
    res.setHeader('content-type', TYPES[path.extname(p)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(); }
}

const read = () => {
  const box = document.getElementById('offlineBanner');
  const lead = document.getElementById('offlineLead');
  const detail = document.getElementById('offlineDetail');
  if (!box || !lead || !detail) return { box: !!box, lead: !!lead, detail: !!detail };
  const lc = getComputedStyle(lead), dc = getComputedStyle(detail);
  const lr = lead.getBoundingClientRect(), dr = detail.getBoundingClientRect();
  const lh = parseFloat(lc.lineHeight) || 1;
  return {
    hidden: box.hidden,
    role: box.getAttribute('role'),
    leadText: (lead.textContent || '').trim(),
    detailText: (detail.textContent || '').trim(),
    leadFirst: !!(lead.compareDocumentPosition(detail) & Node.DOCUMENT_POSITION_FOLLOWING),
    lead: { size: lc.fontSize, weight: lc.fontWeight, display: lc.display, lines: +(lr.height / lh).toFixed(2), h: Math.round(lr.height) },
    detail: { size: dc.fontSize, weight: dc.fontWeight, display: dc.display, marginTop: dc.marginTop, h: Math.round(dr.height) },
    gap: Math.round(dr.y - lr.bottom),
    boxH: Math.round(box.getBoundingClientRect().height),
    joined: ((lead.textContent || '') + ' ' + (detail.textContent || '')).replace(/\s+/g, ' ').trim(),
  };
};

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-banner-lead-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = 'https://localhost:' + server.address().port;
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome', headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost'],
  });

  const boot = async (opts, lang) => {
    const context = await browser.newContext(Object.assign({ ignoreHTTPSErrors: true, viewport: { width: 1000, height: 700 } }, opts || {}));
    await context.addInitScript((lg) => {
      try {
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-offline-told.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: lg, langPick360: true, lowFxHinted: true }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
      } catch (e) {}
    }, lang || 'en');
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.waitForTimeout(400);
    return { context, page, errors };
  };

  try {
    const lines = [];
    for (const vp of [{ name: 'desktop', width: 1000, height: 700 }, { name: 'phone', width: 390, height: 844 }]) {
      const b = await boot({ viewport: { width: vp.width, height: vp.height } });
      const { page, context, errors } = b;
      await context.setOffline(true);
      await page.waitForTimeout(700);
      const st = await page.evaluate(read);
      assert.ok(st.lead && st.detail, vp.name + ': the banner must carry a lead and a detail: ' + JSON.stringify(st));
      assert.equal(st.hidden, false, vp.name + ': the banner is on screen while offline: ' + JSON.stringify(st));
      assert.equal(st.role, 'alert', vp.name + ': the banner is still the alert it was: ' + st.role);

      // No word changed: the two halves put back together are the sentence the banner carried before.
      assert.equal(st.joined, ORIGINAL, vp.name + ': the split must not add, drop or rewrite a word: ' + st.joined);

      // The hierarchy itself, as numbers.
      assert.equal(st.lead.size, '15px', vp.name + ': the lead carries the state at 15px: ' + st.lead.size);
      assert.equal(st.lead.weight, '700', vp.name + ': and at the heavier weight: ' + st.lead.weight);
      assert.equal(st.lead.display, 'block', vp.name + ': on its own line: ' + st.lead.display);
      assert.ok(st.lead.lines <= 1.1, vp.name + ': the lead is one line, not a paragraph: ' + st.lead.lines);
      assert.equal(st.detail.size, '13px', vp.name + ': the detail is the quieter of the two: ' + st.detail.size);
      assert.equal(st.detail.weight, '500', vp.name + ': at the lighter weight: ' + st.detail.weight);
      assert.equal(st.detail.marginTop, '4px', vp.name + ': with 4px of air under the lead: ' + st.detail.marginTop);
      assert.equal(st.leadFirst, true, vp.name + ': the lead comes first in the document, not just on screen');
      if (vp.name === 'phone') await page.locator('#offlineBanner').screenshot({ path: '/downloads/banner-lead-run-phone.png' });
      lines.push(vp.name + ' banner ' + st.boxH + 'px: lead ' + st.lead.size + '/' + st.lead.weight + ' one line, detail ' + st.detail.size + '/' + st.detail.weight + ', gap ' + st.gap + 'px');

      // The round before this one still holds: the banner leaves when the connection comes back.
      await context.setOffline(false);
      await page.waitForFunction(() => document.getElementById('offlineBanner').hidden === true, null, { timeout: 5000 });
      assert.deepEqual(errors, [], vp.name + ': the page must run without errors: ' + errors.join(' | '));
      await context.close();
    }

    // Hindi: the app's own split, not an English one left behind.
    const h = await boot({ viewport: { width: 390, height: 844 } }, 'hi');
    await h.context.setOffline(true);
    await h.page.waitForTimeout(700);
    const hs = await h.page.evaluate(read);
    assert.ok(/[\u0900-\u097F]/.test(hs.leadText), 'the Hindi lead must be in Devanagari: ' + hs.leadText);
    assert.ok(/[\u0900-\u097F]/.test(hs.detailText), 'and so must the detail: ' + hs.detailText.slice(0, 40));
    assert.notEqual(hs.joined, ORIGINAL, 'the Hindi banner must not be the English sentence: ' + hs.joined.slice(0, 40));
    assert.ok(hs.leadText.length < 40, 'the Hindi lead is the short first sentence: ' + hs.leadText.length);
    assert.ok(/\.$/.test(hs.leadText), 'and it ends where the app\'s own sentence ends: ' + hs.leadText.slice(-4));
    assert.equal(hs.lead.size, '15px', 'the Hindi lead carries the same hierarchy: ' + hs.lead.size);
    assert.equal(hs.detail.size, '13px', 'and the Hindi detail the same: ' + hs.detail.size);
    assert.deepEqual(h.errors, [], 'the page must run without errors in Hindi: ' + h.errors.join(' | '));
    lines.push('hindi lead: ' + hs.leadText);
    await h.context.close();

    console.log(lines.join(' | '));
    console.log('ok');
  } finally {
    await browser.close().catch(() => {});
    try { server.close(); } catch (e) {}
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
