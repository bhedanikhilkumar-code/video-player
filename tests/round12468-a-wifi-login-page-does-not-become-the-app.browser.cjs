// Run with: node tests/round-pending-a-wifi-login-page-does-not-become-the-app.browser.cjs
//
// Worker 14, round 12468. The worker's navigation branch accepts a network answer as the app only when the document names
// an app script (Round 490: "a successful navigation is not necessarily our app"). The case that rule exists for is the
// one every person meets on hotel and cafe Wi-Fi: a 200 HTML login page answers the request. If that page becomes the
// saved app, the person's offline copy is replaced by a captive portal - and the next time they open the app with no
// connection they get the login page instead of their videos.
//
// Measured on a real https origin with a real worker: the app is saved, then the site starts answering "/" with a captive
// portal page, and the person reloads. The app must still come up, and the saved document must still be the app's.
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
const PORTAL = '<!doctype html><html><head><title>Sign in to Wi-Fi</title></head><body><h1>Sign in to continue</h1><form><input name="room"><button>Connect</button></form></body></html>';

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

    // The Wi-Fi answers with its login page.
    over['/index.html'] = PORTAL;
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });

    // The app must still be the app - not the login page.
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    const seen = await page.evaluate(async () => {
      const keys = await caches.keys();
      const shellName = keys.filter((k) => k.indexOf('vp-shell-') === 0)[0];
      const c = shellName ? await caches.open(shellName) : null;
      const doc = c ? await c.match('/') : null;
      const text = doc ? await doc.clone().text() : '';
      return {
        title: document.title,
        appRunning: window.__vpMainOk325 === true,
        portalInDom: /Sign in to continue/.test(document.body ? document.body.textContent || '' : ''),
        savedDocNamesAnAppScript: /app-1\.[0-9a-f]+\.js/.test(text),
        savedDocIsThePortal: /Sign in to continue/.test(text),
      };
    });
    assert.equal(seen.appRunning, true, 'the app must still come up behind a captive portal: ' + JSON.stringify(seen));
    assert.equal(seen.portalInDom, false, 'the login page must not be what the person sees: ' + JSON.stringify(seen));
    assert.equal(seen.savedDocNamesAnAppScript, true, 'the saved document must still be the app: ' + JSON.stringify(seen));
    assert.equal(seen.savedDocIsThePortal, false, 'the login page must never be saved as the app: ' + JSON.stringify(seen));
    console.log('a wifi login page does not become the app: ' + JSON.stringify(seen));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
