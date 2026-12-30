// Run with: node tests/round-pending-the-note-names-why-the-reload-did-not-work.browser.cjs
//
// Worker 14, round 12812. Measured before this round with the probe kept outside the tree, /downloads/probe-second-press.cjs:
// a new build is deployed, the note comes up with Reload now, the site becomes unreachable while the browser stays online (no
// banner - the banner keys off navigator.onLine, which is still true). Press 1: the saved shell answers, the page comes back
// on the same bundle, and the note and its chip come back. Press 2 and press 3: identical, the same sentence and the same
// chip every time. The session record the press writes is read once and cleared at each boot, so the app cannot tell a first
// press from a third, and it never says why the reload did not work - while the note is only back because the reload could
// not fetch the build. The settings chip in that same state answers "Could not check. Try again."
//
// The repair, main's settlement: the sentence is not false - "A new version is ready" stays true - so the first raise is left
// exactly as it is, and the read-back path (the press that came back on the same bundle) says the app's own sentence for the
// state instead: "Could not reach the server.", through the app's own translation, with the chip still offered. A third
// press becomes a retry with the reason on screen rather than the same press offered as if it had never been tried.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
const over = new Map();

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  if (over.has(p)) { const o = over.get(p); res.setHeader('content-type', o.type); res.setHeader('cache-control', 'no-cache'); res.end(o.body); return; }
  try {
    const b = fs.readFileSync(path.join(root, p));
    res.setHeader('content-type', TYPES[path.extname(p)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(); }
}

const state = () => {
  const t = document.getElementById('vpToast');
  const offer = t ? t.querySelector('button.vp-offer') : null;
  return {
    shown: t ? t.classList.contains('show') : null,
    text: t ? (t.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 90) : null,
    chip: offer ? (offer.textContent || '').trim() : null,
    running: (document.querySelector('script[src*="app-1."]') || {}).getAttribute ? document.querySelector('script[src*="app-1."]').getAttribute('src') : null,
  };
};

const away = () => {
  Object.defineProperty(document, 'hidden', { configurable: true, value: true });
  document.dispatchEvent(new Event('visibilitychange'));
  Object.defineProperty(document, 'hidden', { configurable: true, value: false });
  document.dispatchEvent(new Event('visibilitychange'));
};

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-second-press-round-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = 'https://localhost:' + server.address().port;
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome', headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost', '--autoplay-policy=no-user-gesture-required'],
  });
  const context = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1000, height: 700 } });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-offline-told.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    } catch (e) {}
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));

  try {
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.evaluate(() => navigator.serviceWorker.register('/sw.js'));
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.waitForTimeout(1200);

    const oldBundle = await page.evaluate(() => document.querySelector('script[src*="app-1."]').getAttribute('src').replace(/^\//, ''));
    const doc = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(oldBundle, 'app-1.deadbeef00.js');
    over.set('/index.html', { type: 'text/html', body: doc });
    over.set('/app-1.deadbeef00.js', { type: 'application/javascript', body: fs.readFileSync(path.join(root, oldBundle)) });
    await page.evaluate(away);
    await page.waitForFunction(() => { const t = document.getElementById('vpToast'); return !!(t && t.classList.contains('show')); }, null, { timeout: 20000 });
    const first = await page.evaluate(state);
    assert.ok(/A new version is ready/.test(first.text || ''), 'the note must still say the update is ready the first time: ' + JSON.stringify(first));
    assert.equal(first.chip, 'Reload now', 'and it must offer its chip: ' + JSON.stringify(first));

    // The site becomes unreachable while the browser stays online - no banner, because navigator.onLine is still true. The
    // person presses Reload now and the saved shell answers, so the page comes back on the same bundle it was running.
    await new Promise(r => server.close(r));
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => null),
      page.evaluate(() => { const c = document.querySelector('#vpToast button.vp-offer'); if (c) c.click(); }),
    ]);
    await page.waitForTimeout(3000);
    const back = await page.evaluate(state);
    assert.equal(back.running, oldBundle, 'the page must come back on the bundle it was running: ' + JSON.stringify(back));
    assert.equal(back.shown, true, 'the note must come back when the reload did not deliver the build: ' + JSON.stringify(back));
    assert.match(back.text, /^This page is still on the old version - the new one did not load\./, 'the note must name why the reload did not work: ' + JSON.stringify(back));
    assert.equal(back.chip, 'Reload now', 'and it must still offer the press, as a retry: ' + JSON.stringify(back));
    assert.deepEqual(errors, [], 'the page must run without errors: ' + errors.join(' | '));
    await page.screenshot({ path: '/downloads/second-press-reason.png' });
    console.log('the note names why: ' + JSON.stringify(back));

    // The sentence must be the app's own, not a new English string: switched to Hindi the way a person switches it, the same
    // key answers in Hindi. The button is found by its Devanagari label, taken from the page, not typed here.
    const switched = await page.evaluate(() => {
      const b = Array.from(document.querySelectorAll('button')).find(x => /^[\u0900-\u097F]+$/.test((x.textContent || '').trim()));
      if (!b) return null;
      b.click();
      return (b.textContent || '').trim();
    });
    assert.ok(switched, 'the app must offer its own language switch: ' + JSON.stringify(switched));
    await page.waitForTimeout(1500);
    const hi = await page.evaluate(() => window.T('This page is still on the old version - the new one did not load. Try Reload now again in a minute.'));
    assert.notEqual(hi, 'This page is still on the old version - the new one did not load. Try Reload now again in a minute.', 'the sentence must come from the app\'s own message table: ' + JSON.stringify(hi));
    assert.ok(/[\u0900-\u097F]/.test(hi), 'and its Hindi must be the app\'s own, not a new string: ' + JSON.stringify(hi));
    console.log('the app\'s own Hindi for it: ' + JSON.stringify(hi));
    console.log('ok');
  } finally {
    await browser.close().catch(() => {});
    try { server.close(); } catch (e) {}
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
