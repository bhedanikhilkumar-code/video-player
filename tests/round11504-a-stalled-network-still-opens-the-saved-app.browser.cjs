// Run with: node tests/round11504-a-stalled-network-still-opens-the-saved-app.browser.cjs
//
// Worker 14, round 11504. sw.js says of a page load: "Network first, but a connection that is 'up' and stalled (lie-fi)
// must not freeze the app: after 4 seconds a page load falls back to the saved copy while the network request keeps
// going and refreshes the cache for next time." That is the promise that makes a saved app worth having on a phone in a
// hotel or a train, and it has never been measured - the gate's offline shell check cuts the network instead of stalling
// it, which is the easy half.
//
// Measured here on a real https origin with a real worker: the server holds the document for sixteen seconds while the
// saved copy is served at about four, and when the stalled answer finally arrives the shell cache takes it.
//
// The guards, shown able to fail, by name, both measured: remove the four-second timer and the navigation waits out the
// whole sixteen seconds, so assertion A fails; stop the network answer refreshing the cache (drop the put) and assertion B
// fails, because the next load would still be served the old document.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
let stall = false;
const STALL_MS = 16000;
const MARK = '<!-- round 11504: the answer that arrived late -->';

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const name = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  const send = () => {
    try {
      let b = fs.readFileSync(path.join(root, name));
      if (stall && name === '/index.html') b = Buffer.from(b.toString('utf8').replace('</body>', MARK + '</body>'));
      res.setHeader('content-type', TYPES[path.extname(name)] || 'application/octet-stream');
      res.setHeader('cache-control', 'no-cache');
      res.end(b);
    } catch (e) { res.statusCode = 404; res.end(); }
  };
  if (stall && name === '/index.html') setTimeout(send, STALL_MS); else send();
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-11504-'));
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
    await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller !== null, null, { timeout: 60000 });

    // A: the network stalls; the saved copy must arrive at about four seconds, not at nine.
    stall = true;
    const t0 = Date.now();
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    const opened = Date.now() - t0;
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 20000 });
    assert.ok(opened < 11000, 'a stalled network must not hold the page for the whole stall: opened in ' + opened + ' ms');
    assert.ok(opened > 3000, 'the fallback is the four-second one, not an instant answer: opened in ' + opened + ' ms');

    // B: the answer that arrived late is the one the cache keeps, so the next load is current.
    await page.waitForTimeout(Math.max(0, STALL_MS - opened + 4000));
    const held = await page.evaluate(async (mark) => {
      const keys = await caches.keys();
      for (const k of keys.filter((x) => x.indexOf('vp-shell-') === 0)) {
        const c = await caches.open(k);
        const hit = await c.match('/');
        if (hit && (await hit.text()).indexOf(mark) >= 0) return k;
      }
      return null;
    }, MARK);
    assert.ok(held, 'the late answer must refresh the saved document: ' + JSON.stringify(held));
    console.log('a stalled network still opens the saved app: ' + JSON.stringify({ opened, refreshed: held }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
