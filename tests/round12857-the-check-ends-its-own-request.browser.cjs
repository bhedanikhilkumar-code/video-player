// GUARD-BUDGET: 180 s - it boots the app twice over HTTPS with a service worker, holds one document request open and
// waits for the chip to answer (round 17588).
// Run with: node tests/round-pending-the-check-ends-its-own-request.browser.cjs
//
// Worker 14, round 12857. Measured before this round with the probe kept outside the tree, /downloads/probe-stalled-check.cjs:
// the check's document request is accepted by the server and never answered. At 1 s the chip is disabled and says "Checking for
// an update..."; at 5 s the request is on the wire; at 20, 40, 60 and 90 seconds the chip is still disabled, still saying the
// same thing, and the request is still open at the server - Chrome gave up on nothing in a minute and a half. The other failure,
// a connection reset under the same request, answers "Could not check. Try again." in 5 seconds, so the case with no sentence is
// the one where nothing fails at all.
//
// The repair: the check ends its own request at sixty seconds - between the five seconds a visible failure answers in and the
// twenty-seven a slow-but-working fetch answered in on the measured line (round 12842), so it cannot cut a fetch that would have
// finished. The abort is what answers, through the failure handler the check already had, so nothing new is said. The wait does
// not get shorter; it gets finite.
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

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  if (p === '/index.html' && url.search.indexOf('check=') >= 0) {
    checkRequests++;
    if (mode === 'hold') { openResponses++; res.on('close', () => { openResponses--; }); return; }   // accepted, never answered
  }
  try {
    const b = fs.readFileSync(path.join(root, p));
    res.setHeader('content-type', TYPES[path.extname(p)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(); }
}

const p_evaluateState = (page) => page.evaluate(state);
const state = () => {
  const b = document.getElementById('updateCheckBtn');
  const m = document.getElementById('updateCheckMsg');
  return { disabled: b ? b.disabled : null, msg: m ? (m.textContent || '').trim() : null };
};

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-abort-check-round-'));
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

    // The request is accepted and never answered. Case A proves the mechanics with the app's own timeout shortened by the
    // instrument, so the abort, the ended request and the sentence are measured in seconds rather than in a minute - and the
    // delay the app asked for is recorded, so the number is measured too, not assumed.
    mode = 'hold';
    await page.evaluate(() => {
      window.__askedDelays = [];
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms) {
        window.__askedDelays.push(ms);
        return real.call(window, fn, ms === 60000 ? 15000 : ms);
      };
    });
    const t0 = Date.now();
    await page.evaluate(() => { document.getElementById('updateCheckBtn').click(); });
    /* Round 17588 (w16): this used to sleep 5500 ms and then demand the document request. The app asks for that document
       four seconds after the registration's own update() settles, so on a loaded box the request landed after the window and
       the guard was red for a check that was working exactly as it should - main's gate saw "the check must have put its
       document request on the wire: 0" on a busy box and this same guard passed on an idle one. The request is waited for. */
    const wire = Date.now() + 25000;
    while (checkRequests < 1 && Date.now() < wire) await page.waitForTimeout(200);
    assert.equal(checkRequests, 1, 'the check must have put its document request on the wire: ' + checkRequests);
    assert.equal(openResponses, 1, 'and the server must be holding it open: ' + openResponses);
    /* and the answer is waited for too, for the same reason: the abort this guard asked the app for fires on a timer that
       starts at the press, and the request it cuts only starts after the fetch's own delay. */
    const settle = Date.now() + 30000;
    let answered = await page.evaluate(state);
    while (answered.disabled !== false && Date.now() < settle) { await page.waitForTimeout(200); answered = await p_evaluateState(page); }
    const asked = await page.evaluate(() => window.__askedDelays || []);
    assert.ok(asked.indexOf(60000) >= 0, 'the app must ask for its own sixty-second timeout: ' + JSON.stringify(asked));
    await page.screenshot({ path: '/downloads/abort-check-answered.png' });
    assert.equal(answered.disabled, false, 'the check must answer when the server never does: ' + JSON.stringify(answered));
    assert.equal(answered.msg, 'Could not check. Try again.', 'and it must say the check could not be done: ' + JSON.stringify(answered));
    assert.equal(checkRequests, 1, 'the answer must come from the one request that was made, not a retry: ' + checkRequests);
    assert.equal(openResponses, 0, 'and that request must have been ended, not left open at the server: ' + openResponses);

    // Case B: the shipped timeout, unshortened. Twenty seconds in, nothing has failed and nothing may be claimed - a timer
    // short enough to cut a slow fetch would answer here, and this is the assertion that catches it.
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.waitForTimeout(1200);
    const before = checkRequests;
    const t1 = Date.now();
    await page.evaluate(() => { document.getElementById('updateCheckBtn').click(); });
    await page.waitForTimeout(Math.max(0, 20000 - (Date.now() - t1)));
    const at20 = await page.evaluate(state);
    assert.equal(at20.disabled, true, 'the check must not give up on a request that may still answer: ' + JSON.stringify(at20));
    assert.equal(at20.msg, 'Checking for an update...', 'and it must still say it is checking: ' + JSON.stringify(at20));
    assert.ok(checkRequests > before, 'and that case must really have pressed the check: ' + checkRequests);
    assert.deepEqual(errors, [], 'the page must run without errors: ' + errors.join(' | '));
    console.log('stalled check: ' + JSON.stringify(answered) + ' (asked ' + JSON.stringify(asked) + '), and still checking at twenty seconds on the shipped timer');
    console.log('ok');
  } finally {
    await browser.close().catch(() => {});
    try { server.close(); } catch (e) {}
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
