// Run with: node tests/round-pending-the-note-comes-back-when-the-person-returns.browser.cjs
//
// Worker 14, round 12787. Measured before this round: the note says "A new version is ready - reload the page to use it."
// and it is raised once per page load with a twenty-second timer. A person watching a video (the note sits at the bottom,
// over the picture in fullscreen), or away from the screen, or on a call, loses it and is never told again - the page's own
// check returns early because it has already told this page once, while the app still knows the update is waiting.
//
// The repair keeps the app's own sentence and chip and only changes when the note may be raised again: on the way back to
// the tab, if this page has already learned a newer build is ready, the note is not currently showing, and ten minutes have
// passed since it last was. No new fetch: the fact was proved by the check that raised it, and the page still runs the
// bundle it was loaded with, so the fact still holds.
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
    text: t ? (t.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80) : null,
    chip: offer ? (offer.textContent || '').trim() : null,
  };
};

const away = () => {
  Object.defineProperty(document, 'hidden', { configurable: true, value: true });
  document.dispatchEvent(new Event('visibilitychange'));
  Object.defineProperty(document, 'hidden', { configurable: true, value: false });
  document.dispatchEvent(new Event('visibilitychange'));
};

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-note-back-'));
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
      // A clock the page can be moved forward on, so "ten minutes later" costs the test nothing.
      window.__realNow = Date.now.bind(Date);
      window.__skew = 0;
      Date.now = function () { return window.__realNow() + window.__skew; };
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
    await page.waitForFunction(() => { const t = document.getElementById('vpToast'); return !!(t && t.classList.contains('show') && (t.textContent || '').indexOf('A new version is ready') >= 0); }, null, { timeout: 20000 });
    const raised = await page.evaluate(state);
    assert.equal(raised.chip, 'Reload now', 'the note must offer its chip the first time: ' + JSON.stringify(raised));

    // The person closes it, or it times out - either way it is gone and they are still on the old build.
    await page.evaluate(() => { const x = document.querySelector('#vpToast button.vp-toast-x3503'); if (x) x.click(); });
    await page.waitForTimeout(800);
    const closed = await page.evaluate(state);
    assert.equal(closed.shown, false, 'the note must be gone after it is closed: ' + JSON.stringify(closed));

    // Coming straight back must NOT nag: inside the ten minutes the note stays away.
    await page.evaluate(away);
    await page.waitForTimeout(2500);
    const soon = await page.evaluate(state);
    assert.equal(soon.shown, false, 'the note must not come back within the ten minutes: ' + JSON.stringify(soon));

    // Ten minutes later, the person comes back to the tab. The app still knows the update is waiting, so it says so again.
    await page.evaluate(() => { window.__skew = 11 * 60 * 1000; });
    await page.evaluate(away);
    await page.waitForTimeout(2500);
    const later = await page.evaluate(state);
    assert.equal(later.shown, true, 'the note must come back when the person returns after ten minutes: ' + JSON.stringify(later));
    assert.ok(/A new version is ready/.test(later.text), 'and it must be the same sentence the note always uses: ' + JSON.stringify(later));
    assert.equal(later.chip, 'Reload now', 'and it must offer the chip again: ' + JSON.stringify(later));
    assert.deepEqual(errors, [], 'the page must run without errors: ' + errors.join(' | '));
    await page.screenshot({ path: '/downloads/note-back.png' });
    console.log('note back: ' + JSON.stringify(later));
    console.log('ok');
  } finally {
    await browser.close().catch(() => {});
    await new Promise(r => server.close(r));
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
