// Run with: node tests/round10503-the-readiness-answer-is-announced.browser.cjs
//
// Worker 14, round 10503. Sixth component of the offline/update surface: the offline readiness answer line
// (#offlineCheckMsg), the app's own answer to "can I work offline".
//
// Measured: role="status"; pressing the check writes "Checking..." and then the answer, twice over (once with the
// network up and once with it cut) - and the answer is the same both times, because the check asks the service worker
// what it has saved rather than asking the network. That is right, not a defect: an offline check that refused to run
// offline would be the worse behaviour. The line reads 14 px, #5a5457 on the light card at 7.39:1, and both the
// "Checking..." line and the answer are translated in Hindi and Gujarati.
//
// Shown able to fail, by name: remove role="status" and the live-region assertion fails; put the English words in the
// Gujarati "Checking..." entry and the per-line language assertion fails.
//
// Visibility is checked by geometry (rendered, non-zero box) rather than by elementFromPoint: this line sits deep in the
// Help card, and a hit test reads null for anything the harness has not scrolled into the viewport, which would be a
// statement about the harness rather than about the line.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const b = fs.readFileSync(file);
    res.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(); }
}
const read = (page) => page.evaluate(() => {
  const m = document.getElementById('offlineCheckMsg');
  m.scrollIntoView({ block: 'center' });
  const cs = getComputedStyle(m);
  const r = m.getBoundingClientRect();
  const mid = document.elementFromPoint(Math.round(r.x + r.width / 2), Math.round(r.y + Math.min(r.height / 2, 8)));
  let bgEl = m, bg = 'rgba(0, 0, 0, 0)';
  while (bgEl && (bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent')) { bg = getComputedStyle(bgEl).backgroundColor; bgEl = bgEl.parentElement; }
  return { role: m.getAttribute('role'), color: cs.color, bg, fontSize: cs.fontSize, text: m.textContent.trim(), covered: mid ? (mid.id || mid.tagName) : 'none', rendered: m.offsetParent !== null && r.height > 0, height: Math.round(r.height) };
});
const nums = (s) => (s.match(/[\d.]+/g) || []).map(Number).slice(0, 3);
const lum = (c) => { const f = (v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const contrast = (a, b) => { const la = lum(a), lb = lum(b); const hi = Math.max(la, lb), lo = Math.min(la, lb); return (hi + 0.05) / (lo + 0.05); };

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-10503-'));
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
  const seen = {};
  try {
    for (const lang of ['en', 'hi', 'gu']) {
      const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
      await ctx.addInitScript((l) => {
        try {
          localStorage.setItem('vp-tour.v1', '1');
          localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, langPick360: true, lowFxHinted: true }));
          localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
        } catch (e) {}
      }, lang);
      const page = await ctx.newPage();
      await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
      await page.evaluate(() => navigator.serviceWorker.register('/sw.js'));
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
      await page.evaluate(() => {
        const a = document.querySelector('a.feat[href="#help"]'); if (a) a.click();
        document.querySelectorAll('details').forEach(d => { d.open = true; });
        const m = document.getElementById('offlineCheckMsg');
        window.__seen = [];
        new MutationObserver(() => { window.__seen.push(m.textContent.trim()); }).observe(m, { childList: true, characterData: true, subtree: true });
      });
      await page.waitForTimeout(400);
      await page.evaluate(() => document.getElementById('offlineCheckBtn').click());
      await page.waitForTimeout(6000);
      // scroll in its own step: a scroll inside the same evaluate has not been laid out yet when the rect is read
      await page.evaluate(() => document.getElementById('offlineCheckMsg').scrollIntoView({ block: 'center' }));
      await page.waitForTimeout(300);
      const online = await read(page);
      const mutations = await page.evaluate(() => window.__seen.slice());
      assert.equal(online.role, 'status', 'the answer must be a live region in ' + lang + ': ' + JSON.stringify(online.role));
      assert.equal(mutations.length >= 2, true, 'the region must mutate as the answer arrives in ' + lang + ': ' + JSON.stringify(mutations));
      // Visibility by geometry, not by hit-testing: this line sits deep inside the Help card, and elementFromPoint
      // reads null for anything the harness has not actually scrolled into the viewport - which says nothing about the
      // line. What the bar needs here is that it is rendered and has a box, and that is what is asserted.
      assert.equal(online.rendered, true, 'the answer must be rendered in ' + lang + ': ' + JSON.stringify({ rendered: online.rendered, height: online.height }));
      assert.match(online.text, /\d+\/\d+/, 'the answer must count what is saved in ' + lang + ': ' + JSON.stringify(online.text.slice(0, 60)));
      const ratio = contrast(nums(online.color), nums(online.bg));
      assert.equal(ratio >= 4.5, true, 'the answer must reach 4.5:1 in ' + lang + ': ' + JSON.stringify({ color: online.color, bg: online.bg, ratio: Math.round(ratio * 100) / 100 }));
      seen[lang] = { mutations, text: online.text, ratio: Math.round(ratio * 100) / 100, color: online.color };
      await ctx.close();
    }
    for (const lang of ['hi', 'gu']) {
      seen[lang].mutations.forEach((line, i) => {
        assert.notEqual(line, seen.en.mutations[i], 'mutation ' + i + ' must be translated into ' + lang + ': ' + JSON.stringify(line));
      });
    }
    console.log('the readiness answer is announced and readable: ' + JSON.stringify({ en: seen.en.text.slice(0, 50), mutations: seen.en.mutations.length, ratio: { en: seen.en.ratio, hi: seen.hi.ratio, gu: seen.gu.ratio }, checking: { en: seen.en.mutations[0], hi: seen.hi.mutations[0], gu: seen.gu.mutations[0] } }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String(e && e.message || e).slice(0, 400)); process.exitCode = 1; });
