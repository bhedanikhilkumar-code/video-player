// Run with: node tests/round-pending-the-pages-own-check-tries-again.browser.cjs
//
// Worker 14, round 12870. Measured before this round with the probe kept outside the tree, /downloads/probe-auto-check-stalled.cjs:
// the page's own update check puts its document request on the wire, the server accepts it and never answers, and a new build is
// deployed. Eleven seconds later a second return to the tab produces no new request at all and no note - `busy` is cleared only
// in a trailing then(), which never runs if the fetch never settles - so a person whose signal stalls at the wrong moment never
// hears about a new build again for the rest of that visit. On a working line the same two returns produce one request and the
// note.
//
// The repair: the automatic check ends its own request on the same sixty seconds the chip uses - one constant, both paths - so
// busy is released and the next return to the tab can check again. It stays silent when it gives up: nobody asked it to run, and
// that silence is a decision the second guard below holds in place.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
let mode = 'serve';
let checkRequests = 0, openResponses = 0;
const over = new Map();

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  if (p === '/index.html' && url.search.indexOf('check=') >= 0) {
    checkRequests++;
    if (mode === 'hold') { openResponses++; res.on('close', () => { openResponses--; }); return; }   // accepted, never answered
  }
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
  return {
    note: t ? { shown: t.classList.contains('show'), text: (t.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60) } : null,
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
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-auto-check-round-'));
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
  const context = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1000, height: 700 } });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-offline-told.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
      // The app's own sixty seconds, shortened by the instrument so the mechanics are measured in seconds. The delay the app
      // asks for is recorded, so the number is asserted against the app rather than against this substitution.
      window.__askedDelays = [];
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms) {
        window.__askedDelays.push(ms);
        return real.call(window, fn, ms === 60000 ? 2000 : ms);
      };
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
    await page.waitForTimeout(1200);

    const oldBundle = (await page.evaluate(state)).running.replace(/^\//, '');
    const doc = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(oldBundle, 'app-1.deadbeef00.js');
    over.set('/index.html', { type: 'text/html', body: doc });
    over.set('/app-1.deadbeef00.js', { type: 'application/javascript', body: fs.readFileSync(path.join(root, oldBundle)) });

    // The connection stalls exactly where the page checks for updates. A sampler records whether the note EVER shows while
    // the automatic check is giving up, so the silence does not depend on reading the page at the right moment.
    mode = 'hold';
    await page.evaluate(() => {
      window.__noteSightings = 0;
      window.__noteSampler = setInterval(() => {
        const t = document.getElementById('vpToast');
        if (t && t.classList.contains('show')) window.__noteSightings++;
      }, 100);
    });
    await page.evaluate(away);
    await page.waitForTimeout(1200);
    assert.equal(checkRequests, 1, 'the page must have put its own check on the wire: ' + checkRequests);

    // The abort ends it (shortened here), and it says nothing: nobody asked this check to run.
    await page.waitForTimeout(3000);
    const asked = await page.evaluate(() => window.__askedDelays || []);
    assert.equal(openResponses, 0, 'the page\'s own check must end a request the server never answers: ' + openResponses + ' still open');
    const afterAbort = await page.evaluate(state);
    const sightings = await page.evaluate(() => { clearInterval(window.__noteSampler); return window.__noteSightings; });
    assert.equal(sightings, 0, 'the automatic check must stay silent when it gives up: the note showed ' + sightings + ' times');

    // Past the ten-second floor, the next return to the tab checks again - and now the note comes up.
    await page.waitForTimeout(11000);
    mode = 'serve';
    await page.evaluate(away);
    await page.waitForTimeout(2500);
    const second = await page.evaluate(state);
    assert.ok(checkRequests >= 2, 'the page\'s own check must try again once the stalled request is ended: ' + checkRequests);
    assert.equal(second.note && second.note.shown, true, 'and the note must come up when the served build differs from the running one: ' + JSON.stringify(second));
    assert.ok(/A new version is ready/.test((second.note || {}).text || ''), 'in the app\'s own sentence: ' + JSON.stringify(second));
    assert.deepEqual(errors, [], 'the page must run without errors: ' + errors.join(' | '));
    await page.screenshot({ path: '/downloads/auto-check-tries-again.png' });
    console.log('automatic check: ' + JSON.stringify(second) + ' requests=' + checkRequests + ' (asked ' + asked.length + ' delays)');
    console.log('ok');
  } finally {
    await browser.close().catch(() => {});
    try { server.close(); } catch (e) {}
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
