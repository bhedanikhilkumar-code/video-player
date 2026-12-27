// Run with: node tests/round-pending-the-note-waits-for-the-connection.browser.cjs
//
// Worker 14, round 12799. Measured before this round with the probe kept outside the tree, /downloads/probe-offline-note.cjs: a new build is deployed while
// the page is online, the note comes up with Reload now. The connection drops - the banner comes up and says the true thing,
// "You're offline..." - and the note stays up beside it, still offering Reload now. The press is answered by the saved shell:
// the page comes back on the same bundle and the note and its chip come back with it (round 12657's read-back), so the page
// tells the person to reload to use an update, twice, while it knows there is no connection. The settings chip in the same
// state answers "You are offline - the check needs internet." - the app has the words, and the note's path never asks.
//
// The repair, main's settlement: while the page knows it is offline the note is not raised at all - the banner already owns
// that space with the true sentence, and a note saying "reload the page to use it" with nothing to press reads unfinished.
// The return-to-tab re-raise stays quiet while offline, so the ten-minute floor cannot re-offer a reload that cannot work.
// The online event raises the note, so the person hears it at the moment it becomes actionable. No new sentence anywhere.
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
  const b = document.getElementById('offlineBanner');
  return {
    online: navigator.onLine,
    banner: b ? !b.hidden : null,
    shown: t ? t.classList.contains('show') : null,
    text: t ? (t.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80) : null,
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
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-offline-note-round-'));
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
    assert.equal(raised.chip, 'Reload now', 'the note must offer its chip while the page is online: ' + JSON.stringify(raised));

    // The connection goes: the browser is offline and the site cannot be reached (a closed server - the worker's own
    // fetches ignore context.setOffline, so the server is what models "the site is unreachable").
    await context.setOffline(true);
    await new Promise(r => server.close(r));
    await page.waitForTimeout(600);
    const offlineUp = await page.evaluate(state);
    assert.equal(offlineUp.online, false, 'the page must know it is offline: ' + JSON.stringify(offlineUp));
    assert.equal(offlineUp.banner, true, 'the banner must be up while the page is offline: ' + JSON.stringify(offlineUp));

    // The person presses the Reload now that is on screen. The saved shell answers and the page comes back on the same
    // bundle - and, with this round, without a note: there is nothing a reload can fetch until the connection returns.
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => null),
      page.evaluate(() => { const c = document.querySelector('#vpToast button.vp-offer'); if (c) c.click(); }),
    ]);
    await page.waitForTimeout(2500);
    const back = await page.evaluate(state);
    assert.equal(back.online, false, 'the page must still know it is offline after the reload: ' + JSON.stringify(back));
    assert.equal(back.banner, true, 'the banner must be up after the reload while offline: ' + JSON.stringify(back));
    assert.equal(back.shown, false, 'the note must not offer a reload while the page knows it is offline: ' + JSON.stringify(back));

    // And the ten-minute re-raise must stay quiet too: a floor that fires offline re-offers the same impossible press.
    await page.evaluate(() => { window.__skew = 11 * 60 * 1000; });
    await page.evaluate(away);
    await page.waitForTimeout(2500);
    const offlineLater = await page.evaluate(state);
    assert.equal(offlineLater.shown, false, 'the ten-minute re-raise must stay quiet while the page is offline: ' + JSON.stringify(offlineLater));

    // The connection comes back. No tab switch, no check: the online event is the only thing that can raise it here, and the
    // person hears it at the moment the press would work.
    await context.setOffline(false);
    await page.waitForTimeout(2500);
    const online = await page.evaluate(state);
    assert.equal(online.online, true, 'the page must know the connection is back: ' + JSON.stringify(online));
    assert.equal(online.shown, true, 'the note must come back when the connection does: ' + JSON.stringify(online));
    assert.ok(/A new version is ready/.test(online.text || ''), 'and it must be the same sentence the note always uses: ' + JSON.stringify(online));
    assert.equal(online.chip, 'Reload now', 'and it must offer the chip again: ' + JSON.stringify(online));
    assert.deepEqual(errors, [], 'the page must run without errors: ' + errors.join(' | '));
    await page.screenshot({ path: '/downloads/offline-note-returns.png' });
    console.log('note waits for the connection: ' + JSON.stringify(online));
    console.log('ok');
  } finally {
    await browser.close().catch(() => {});
    try { server.close(); } catch (e) {}
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
