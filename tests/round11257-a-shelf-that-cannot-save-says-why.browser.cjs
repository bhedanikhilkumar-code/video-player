// Run with: node tests/round11257-a-shelf-that-cannot-save-says-why.browser.cjs
//
// Worker 14, round 11257. The app has one way of saying why a control is unavailable - window.vpWhyDisabled, added in
// round 8397 because "a greyed control that says nothing is a dead end" - and the shelf's save button did not use it.
// Measured before the fix, in a browser with storage blocked: "Save device files offline" was disabled with no
// aria-describedby at all, so a person reading the shelf (or a screen reader landing on the button) got a greyed control
// and no reason for it. The only sentence on the card was the status line, "This browser cannot read the offline shelf
// right now. Your original files are unchanged." - about reading, while the button that is dead is the one that writes.
//
// The reason now comes through the app's own helper, in a sentence composed from the app's own words: the read line's
// "this browser cannot ... right now" and "your original files are unchanged", plus "offline copies" from the saving
// line. Hindi and Gujarati are composed from the same sources.
//
// The guards, shown able to fail, by name: drop the wiring (never call the helper) and assertion A fails with a null
// aria-describedby; call it always, storage or not, and assertion C fails on a healthy browser.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
const EN = 'This browser cannot save offline copies right now. Your original files are unchanged.';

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

const shelf = (page) => page.evaluate(() => {
  const pick = document.getElementById('offlinePick432');
  const id = pick ? pick.getAttribute('aria-describedby') : null;
  const line = id ? document.getElementById(id) : null;
  return {
    hasIndexedDB: !!window.indexedDB,
    disabled: pick ? pick.disabled : null,
    describedBy: id,
    lineText: line ? line.textContent.trim() : null,
    lineVisible: line ? !!(line.offsetParent !== null && getComputedStyle(line).visibility !== 'hidden') : null,
  };
});

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-11257-'));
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
  const open = async (lang, noStorage) => {
    const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
    await ctx.addInitScript(({ l, block }) => {
      try {
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, langPick360: true, lowFxHinted: true }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
      } catch (e) {}
      if (block) { try { Object.defineProperty(window, 'indexedDB', { get() { return undefined; }, configurable: true }); } catch (e) {} }
    }, { l: lang, block: noStorage });
    const page = await ctx.newPage();
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.evaluate(() => { document.getElementById('offlineShelf432').open = true; });
    await page.waitForTimeout(1200);
    return { ctx, page };
  };
  try {
    // A: a browser with no storage says why its save button is dead.
    const a = await open('en', true);
    const blocked = await shelf(a.page);
    assert.equal(blocked.hasIndexedDB, false, 'the probe must really run without IndexedDB: ' + JSON.stringify(blocked));
    assert.equal(blocked.disabled, true, 'with no storage the save button must be disabled: ' + JSON.stringify(blocked));
    assert.notEqual(blocked.describedBy, null, 'a disabled save button must say why through aria-describedby: ' + JSON.stringify(blocked));
    assert.equal(blocked.lineText, EN, 'the reason must be the sentence about saving, not a generic one: ' + JSON.stringify(blocked));
    assert.equal(blocked.lineVisible, true, 'the reason must be visible on the card: ' + JSON.stringify(blocked));
    await a.ctx.close();

    // B: the reason is translated, not an English fallback.
    for (const lang of ['hi', 'gu']) {
      const b = await open(lang, true);
      const s = await shelf(b.page);
      assert.notEqual(s.describedBy, null, 'the reason must be wired in ' + lang + ': ' + JSON.stringify(s));
      assert.equal(s.lineText === EN, false, 'the reason must not stay English in ' + lang + ': ' + JSON.stringify(s.lineText));
      assert.equal(s.lineText.trim().length > 0, true, 'the reason must have text in ' + lang + ': ' + JSON.stringify(s.lineText));
      console.log(lang + ' reason: ' + JSON.stringify(s.lineText));
      await b.ctx.close();
    }

    // C: a healthy browser is left alone.
    const c = await open('en', false);
    const healthy = await shelf(c.page);
    assert.equal(healthy.disabled, false, 'a healthy browser keeps the save button pressable: ' + JSON.stringify(healthy));
    assert.equal(healthy.describedBy, null, 'a healthy browser must not carry the no-storage reason: ' + JSON.stringify(healthy));
    await c.ctx.close();
    console.log('a shelf that cannot save says why: ' + JSON.stringify({ blocked: blocked.lineText, healthyDescribedBy: healthy.describedBy }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 600)); process.exitCode = 1; });
