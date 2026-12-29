// Run with: node tests/round10500-the-player-error-slot-is-readable-and-announced.browser.cjs
//
// Worker 14, round 10500. Third component of the offline/update surface: the player error slot (#playerError), the line
// a person reads when the app refuses to play something. It is not a control, so the bar here is: announced to a screen
// reader, actually visible where it sits, readable in both themes, and translated into all three languages.
//
// Measured: role="alert", 14 px at weight 600, colour #c9252f on the light card, which this test computes in-page at
// 5.54:1 - above the 4.5:1 AA line for this size; nothing covers it (elementFromPoint at its centre returns the slot
// itself); and the offline refusal is translated in Hindi and Gujarati rather than falling back to English. The dark
// theme's values were computed from the CSS variables rather than driven - #ff7a83 on #1f1a1d is 6.83:1 - so this test
// pins the light theme only, and says so.
//
// Shown able to fail, by name: delete role="alert" from the element in index.html and assertion 1 fails; set the light
// theme's --red to #f0b0b0 and the contrast assertion fails.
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
  const e = document.getElementById('playerError');
  const cs = getComputedStyle(e);
  const r = e.getBoundingClientRect();
  const mid = document.elementFromPoint(Math.round(r.x + r.width / 2), Math.round(r.y + Math.min(r.height / 2, 10)));
  let bgEl = e, bg = 'rgba(0, 0, 0, 0)';
  while (bgEl && (bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent')) { bg = getComputedStyle(bgEl).backgroundColor; bgEl = bgEl.parentElement; }
  return { hidden: e.hidden, role: e.getAttribute('role'), color: cs.color, bg, fontSize: cs.fontSize, fontWeight: cs.fontWeight, covered: mid ? (mid.id || mid.tagName) : 'none', text: e.textContent.trim() };
});
const nums = (s) => (s.match(/[\d.]+/g) || []).map(Number).slice(0, 3);
const lum = (c) => {
  const f = (v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
};
const contrast = (a, b) => { const la = lum(a), lb = lum(b); const hi = Math.max(la, lb), lo = Math.min(la, lb); return (hi + 0.05) / (lo + 0.05); };

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-10500-'));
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
          localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaaaa', title: 'Queued one' }], favs: [], later: [], hist: [] }));
        } catch (e) {}
      }, lang);
      const page = await ctx.newPage();
      await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
      await ctx.setOffline(true);
      await page.waitForTimeout(300);
      await page.click('button.uq3-item');
      // Round 14756 (w12): this slept 1500 ms and then read the slot. It waits for the slot to be shown, which is the
      // state the assertions below are about.
      await page.waitForFunction(() => { const e = document.getElementById('playerError'); if (!e) return false;
        const s = getComputedStyle(e); return !e.hidden && s.display !== 'none' && s.visibility !== 'hidden'; }, null, { timeout: 15000 });
      const st = await read(page);
      assert.equal(st.hidden, false, 'the refusal must be shown in ' + lang + ': ' + JSON.stringify(st));
      assert.equal(st.role, 'alert', 'the refusal must be announced as an alert in ' + lang + ': ' + JSON.stringify(st.role));
      assert.equal(st.covered, 'playerError', 'nothing may cover the refusal in ' + lang + ': ' + JSON.stringify(st.covered));
      assert.ok(st.text.length > 20, 'the refusal must say something in ' + lang);
      seen[lang] = st;
      await ctx.close();
    }
    assert.notEqual(seen.hi.text, seen.en.text, 'the Hindi refusal must be translated: ' + JSON.stringify(seen.hi.text.slice(0, 30)));
    assert.notEqual(seen.gu.text, seen.en.text, 'the Gujarati refusal must be translated: ' + JSON.stringify(seen.gu.text.slice(0, 30)));

    for (const [lang, st] of Object.entries(seen)) {
      const fg = nums(st.color), bg = nums(st.bg);
      const ratio = contrast(fg, bg);
      assert.equal(ratio >= 4.5, true, 'the refusal must reach 4.5:1 against its background in ' + lang + ': ' + JSON.stringify({ fg: st.color, bg: st.bg, ratio: Math.round(ratio * 100) / 100 }));
      seen[lang].ratio = Math.round(ratio * 100) / 100;
    }
    console.log('the player error slot is readable and announced: ' + JSON.stringify({ role: seen.en.role, color: seen.en.color, bg: seen.en.bg, contrast: { en: seen.en.ratio, hi: seen.hi.ratio, gu: seen.gu.ratio }, covered: seen.en.covered }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String(e && e.message || e).slice(0, 400)); process.exitCode = 1; });
