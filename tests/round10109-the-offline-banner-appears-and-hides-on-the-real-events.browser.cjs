// Run with: node tests/round10109-the-offline-banner-appears-and-hides-on-the-real-events.browser.cjs
//
// Worker 14, round 10109. Second component of the offline/update surface: the offline banner (#offlineBanner,
// role="alert"). It has no controls, so the 44-pixel target half of the bar does not apply; what has to hold is that it
// appears and disappears on the real online and offline events rather than only at load, that it is actually visible
// where it sits, and that it reads in English, Hindi and Gujarati.
//
// Measured before this test: online it is hidden (display none); on the offline event it becomes display block, 69 px
// tall in English, 48 in Hindi and 47 in Gujarati at 14 px / 21 px line height, at top 254, and elementFromPoint at its
// centre returns the banner itself, so nothing covers it; back online it hides again.
//
// Shown able to fail, by name: make netState() show the banner unconditionally (hidden = false) and assertion 1 fails
// with it visible while online; delete the "#offlineBanner" entry from the Gujarati table and assertion 4 fails with
// Gujarati reading English.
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
  const b = document.getElementById('offlineBanner');
  const cs = getComputedStyle(b);
  const r = b.getBoundingClientRect();
  const mid = document.elementFromPoint(Math.round(r.x + r.width / 2), Math.round(r.y + Math.min(r.height / 2, 20)));
  // Round 14536 (w14): the hit test asks whether anything foreign sits on the banner, and until round 12943 the answer was
  // the banner itself - the banner was one paragraph. That round split it into a lead and a detail, both blocks inside it, so
  // the point the test samples (the banner's top 20px) now lands on the banner's own lead and the guard called a correct page
  // covered. A child of the banner is not something covering it: the banner counts as itself when the hit element is it or
  // sits inside it, and anything else is still named by its id, which is what the assertion below reads.
  const inside = !!(mid && (mid === b || b.contains(mid)));
  return { hidden: b.hidden, display: cs.display, fontSize: cs.fontSize, lineHeight: cs.lineHeight, h: Math.round(r.height), w: Math.round(r.width), top: Math.round(r.top), covered: mid ? (inside ? 'offlineBanner' : (mid.id || mid.tagName)) : 'none', text: b.textContent.trim() };
});

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-10109-'));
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

      const online = await read(page);
      assert.equal(online.hidden, true, 'the banner must be hidden while online in ' + lang + ': ' + JSON.stringify(online));
      assert.equal(online.display, 'none', 'a hidden banner must not paint in ' + lang + ': ' + JSON.stringify(online));

      await ctx.setOffline(true);
      await page.waitForTimeout(400);
      const off = await read(page);
      assert.equal(off.hidden, false, 'the banner must appear on the offline event in ' + lang + ': ' + JSON.stringify(off));
      assert.equal(off.display, 'block', 'the banner must paint when offline in ' + lang + ': ' + JSON.stringify(off));
      assert.equal(off.h >= 40, true, 'the banner must be tall enough to read in ' + lang + ': ' + JSON.stringify(off));
      assert.equal(off.covered, 'offlineBanner', 'nothing may cover the banner in ' + lang + ': ' + JSON.stringify(off));
      assert.equal(off.fontSize, '14px', 'the banner must keep its readable size in ' + lang + ': ' + JSON.stringify(off));

      await ctx.setOffline(false);
      await page.waitForTimeout(400);
      const back = await read(page);
      assert.equal(back.hidden, true, 'the banner must hide again on the online event in ' + lang + ': ' + JSON.stringify(back));

      seen[lang] = { h: off.h, fontSize: off.fontSize, lineHeight: off.lineHeight, top: off.top, text: off.text };
      await ctx.close();
    }
    assert.notEqual(seen.hi.text, seen.en.text, 'the Hindi banner must be translated, not an English fallback: ' + JSON.stringify(seen.hi.text.slice(0, 40)));
    assert.notEqual(seen.gu.text, seen.en.text, 'the Gujarati banner must be translated, not an English fallback: ' + JSON.stringify(seen.gu.text.slice(0, 40)));
    console.log('the offline banner appears and hides on the real events: ' + JSON.stringify({ heights: { en: seen.en.h, hi: seen.hi.h, gu: seen.gu.h }, fontSize: seen.en.fontSize, lineHeight: seen.en.lineHeight, top: seen.en.top }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String(e && e.message || e).slice(0, 400)); process.exitCode = 1; });
