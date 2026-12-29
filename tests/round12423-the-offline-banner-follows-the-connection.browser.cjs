// Run with: node tests/round-pending-the-offline-banner-follows-the-connection.browser.cjs
//
// Worker 14, round 12423. The app tells the person when the connection is gone: a banner that says their library and
// settings stay on this device and that device files and saved copies still play. It is set from navigator.onLine at
// boot and on the offline and online events. What nobody measured is the live case - the connection dropping while the
// person is on the page, and coming back - which is the case the banner is for. A banner that only ever appears after a
// reload, or that never goes away again, is worse than none: one is silent, the other is a lie that stays on screen.
//
// Measured on a real https origin with a real worker, with the browser's own network emulation rather than a dispatched
// event, so the offline and online events are the real ones.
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
  const name = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  try {
    const b = fs.readFileSync(path.join(root, name));
    res.setHeader('content-type', TYPES[path.extname(name)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(); }
}

// What the person can actually see: the banner element, its hidden attribute, and whether it has a box on screen.
function banner() {
  const el = document.getElementById('offlineBanner');
  if (!el) return { found: false };
  const r = el.getBoundingClientRect();
  return { found: true, hidden: el.hidden, w: Math.round(r.width), h: Math.round(r.height), online: navigator.onLine };
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-pend-'));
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
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    } catch (e) {}
  });
  const page = await ctx.newPage();
  try {
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });

    const online1 = await page.evaluate(banner);
    assert.ok(online1.found, 'the app must have the offline banner: ' + JSON.stringify(online1));
    assert.equal(online1.hidden, true, 'with the network up the banner must be hidden: ' + JSON.stringify(online1));

    // The connection drops while the person is on the page.
    await ctx.setOffline(true);
    await page.waitForFunction(() => document.getElementById('offlineBanner') && document.getElementById('offlineBanner').hidden === false,
      null, { timeout: 15000, polling: 100 });
    const offline = await page.evaluate(banner);
    assert.equal(offline.online, false, 'the browser must really be offline for this measurement: ' + JSON.stringify(offline));
    assert.ok(offline.w > 0 && offline.h > 0, 'the banner must have a box on screen, not just an attribute: ' + JSON.stringify(offline));

    // And it comes back.
    await ctx.setOffline(false);
    await page.waitForFunction(() => document.getElementById('offlineBanner') && document.getElementById('offlineBanner').hidden === true,
      null, { timeout: 15000, polling: 100 });
    const online2 = await page.evaluate(banner);
    assert.equal(online2.online, true, 'the browser must really be back online: ' + JSON.stringify(online2));
    assert.equal(online2.hidden, true, 'the banner must go when the connection returns: ' + JSON.stringify(online2));

    console.log('the offline banner follows the connection: ' + JSON.stringify({ online1, offline, online2 }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
