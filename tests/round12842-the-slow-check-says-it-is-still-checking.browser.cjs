// Run with: node tests/round-pending-the-slow-check-says-it-is-still-checking.browser.cjs
//
// Worker 14, round 12842. Measured before this round with the probe kept outside the tree, /downloads/probe-slow-update-check.cjs,
// on a throttled line (10 s latency, 400 kbps; the document is 1,106,730 bytes, about 22 s): the chip disables and says
// "Checking for an update...", the document fetch starts at 4 s, and at 21 s the twenty-second fallback says "The update is
// still downloading - it will finish on its own. Check again in a minute." - a download that was never started, for an update
// that was never found - and hands the chip back. Pressed again, it starts a SECOND full document fetch, and the first check's
// real answer is thrown away when it arrives, because the fallback already marked that check settled.
//
// The repair: the twenty-second timer must not speak for a check that is still running. While the document fetch is in flight
// the chip stays disabled and keeps "Checking for an update...", a second press cannot start a second download, and the fetch's
// own answer is what the person finally sees. The worker-download sentence stays for an update that was found and is installing.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
let checkHits = 0;

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  if (p === '/index.html' && url.search.indexOf('check=') >= 0) checkHits++;
  try {
    const b = fs.readFileSync(path.join(root, p));
    res.setHeader('content-type', TYPES[path.extname(p)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(); }
}

const state = () => {
  const b = document.getElementById('updateCheckBtn');
  const m = document.getElementById('updateCheckMsg');
  return { disabled: b ? b.disabled : null, msg: m ? (m.textContent || '').trim() : null };
};

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-slow-check-round-'));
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
  const cdp = await context.newCDPSession(page);

  try {
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.evaluate(() => navigator.serviceWorker.register('/sw.js'));
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForTimeout(1200);

    // A slow line rather than a dead one: twenty seconds of latency each way. The document is about 1.1 MB and the rate is
    // high enough that the latency, not the bytes, is what keeps the check running past its twenty-second fallback.
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 20000, downloadThroughput: 1000000, uploadThroughput: 1000000 });

    const t0 = Date.now();
    await page.evaluate(() => { document.getElementById('updateCheckBtn').click(); });
    await page.waitForTimeout(1500);
    const early = await page.evaluate(state);
    assert.equal(early.disabled, true, 'the chip must go disabled while the check runs: ' + JSON.stringify(early));

    // Past the twenty-second fallback, with the document still on its way. Nothing has been found and nothing is installing.
    await page.waitForTimeout(Math.max(0, 21000 - (Date.now() - t0)));
    const at21 = await page.evaluate(state);
    assert.equal(at21.disabled, true, 'the chip must still be disabled while the document is still downloading: ' + JSON.stringify(at21));
    assert.equal(at21.msg, 'Checking for an update...', 'the check must still say it is working, not name a download it never started: ' + JSON.stringify(at21));
    await page.screenshot({ path: '/downloads/slow-check-still-working.png' });

    // The person presses again, because nothing has been said yet. A disabled chip cannot start a second download.
    const before = checkHits;
    await page.evaluate(() => { const b = document.getElementById('updateCheckBtn'); if (b) b.click(); });
    await page.waitForTimeout(Math.max(0, 27000 - (Date.now() - t0)));
    assert.equal(checkHits, before, 'a second press must not start a second document download: ' + (checkHits - before) + ' extra');

    // And the answer the fetch was carrying is the answer the person gets.
    await page.waitForFunction(() => {
      const m = document.getElementById('updateCheckMsg');
      return !!(m && (m.textContent || '').trim() && (m.textContent || '').indexOf('Checking for an update') < 0);
    }, null, { timeout: 35000 }).catch(() => null);
    const answered = await page.evaluate(state);
    assert.equal(answered.disabled, false, 'the chip must be usable again once the check has answered: ' + JSON.stringify(answered));
    assert.equal(answered.msg, 'You have the latest version.', 'the check must print the answer it fetched, not leave its fallback sentence: ' + JSON.stringify(answered));
    assert.equal(checkHits, before, 'and the answer must come from the one download that was started: ' + checkHits);
    assert.deepEqual(errors, [], 'the page must run without errors: ' + errors.join(' | '));
    console.log('slow check: ' + JSON.stringify(answered) + ' after ' + Math.round((Date.now() - t0) / 1000) + ' s, one document fetch');
    console.log('ok');
  } finally {
    await browser.close().catch(() => {});
    try { server.close(); } catch (e) {}
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
