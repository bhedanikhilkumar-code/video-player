// Run with: node tests/round-pending-an-update-that-meets-a-login-page-keeps-the-saved-app.browser.cjs
//
// Worker 14, round 12469. The other half of the captive-portal promise, and the one that costs the person their app: a
// NEW worker installing while the site answers with a Wi-Fi login page. The worker validates what it saves before it
// accepts it (verifiedShellEntry: "A 200 Wi-Fi portal must not become the new offline app and evict a working older shell
// on activate"), so the install must fail and the older saved app must survive. If the portal wins, the person's offline
// copy is replaced by a login page and the next offline open is that page.
//
// Measured on a real https origin with a real worker: the app is saved, then the site starts answering "/" with a portal
// and ships new sw.js bytes, the browser is asked to check for an update, and afterwards the saved document and the
// offline open are read.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
const over = {};
const PORTAL = '<!doctype html><html><head><title>Sign in to Wi-Fi</title></head><body><h1>Sign in to continue</h1></body></html>';

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const name = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  try {
    const b = over[name] !== undefined ? Buffer.from(over[name]) : fs.readFileSync(path.join(root, name));
    res.setHeader('content-type', TYPES[path.extname(name)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(); }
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
    await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller !== null, null, { timeout: 60000 });

    // A new worker arrives while the site is answering with a login page.
    over['/index.html'] = PORTAL;
    over['/sw.js'] = fs.readFileSync(path.join(root, 'sw.js'), 'utf8') + '\n// round 12469: an update that meets a portal\n';
    await page.evaluate(async () => { const reg = await navigator.serviceWorker.getRegistration(); await reg.update().catch(() => {}); });
    await page.waitForTimeout(4000);

    const saved = await page.evaluate(async () => {
      const keys = await caches.keys();
      const shellName = keys.filter((k) => k.indexOf('vp-shell-') === 0)[0];
      const c = shellName ? await caches.open(shellName) : null;
      const doc = c ? await c.match('/') : null;
      const text = doc ? await doc.clone().text() : '';
      const reg = await navigator.serviceWorker.getRegistration();
      return {
        savedDocNamesAnAppScript: /app-1\.[0-9a-f]+\.js/.test(text),
        savedDocIsThePortal: /Sign in to continue/.test(text),
        installing: !!reg.installing, waiting: !!reg.waiting,
      };
    });
    assert.equal(saved.savedDocIsThePortal, false, 'the login page must never replace the saved app: ' + JSON.stringify(saved));
    assert.equal(saved.savedDocNamesAnAppScript, true, 'the saved app must survive the failed install: ' + JSON.stringify(saved));
    assert.equal(saved.waiting, false, 'a worker that could not validate the app must not sit waiting to take over: ' + JSON.stringify(saved));

    // And the person still has their app with the network down.
    await ctx.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    const offlineOpen = await page.evaluate(() => ({ title: document.title, app: window.__vpMainOk325 === true, online: navigator.onLine, portal: /Sign in to continue/.test(document.body.textContent || '') }));
    assert.equal(offlineOpen.app, true, 'the saved app must still open with the network down: ' + JSON.stringify(offlineOpen));
    assert.equal(offlineOpen.portal, false, 'the login page must not be what opens: ' + JSON.stringify(offlineOpen));
    console.log('an update that meets a login page keeps the saved app: ' + JSON.stringify({ saved, offlineOpen }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
