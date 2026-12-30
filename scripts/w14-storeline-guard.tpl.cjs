// Round %NUM% (w14): the storage line names the bytes the app can count, and says when the browser will not report the rest.
//
// Worker 14. Measured on the base: with navigator.storage.estimate refusing to answer, "App data on this device" read
// 4.1 KB while the shelf card on the same screen read "Offline files: 1 · 2.0 MB of 250 MB". The shelf and the gallery
// publish their own totals, so the line can name them without the browser; and a browser that will not report the rest
// has to be said out loud rather than the line reading as the whole total. The control is the same page with a working
// estimate: it keeps the line it always had, with no such sentence.
//
// Run with: node tests/round%NUM%-the-storage-line-names-what-the-app-can-count.browser.cjs
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
const CANNOT = 'The browser would not report the rest of its storage.';

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  try {
    const b = fs.readFileSync(path.join(root, p));
    res.setHeader('content-type', TYPES[path.extname(p)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(); }
}

async function measure(browser, origin, refuses) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 } });
  if (refuses) {
    await ctx.addInitScript(() => {
      try {
        Object.defineProperty(navigator.storage, 'estimate', {
          value: function () { return Promise.reject(new Error('the browser will not report')); }, configurable: true,
        });
      } catch (e) {}
    });
  }
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
  await p.waitForTimeout(2500);
  await p.evaluate(() => { const c = document.getElementById('offlineShelf432'); if (c) c.open = true; });
  // two megabytes the app itself can count, saved through the app's own shelf
  await p.setInputFiles('#offlineFiles432', [{ name: 'two.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(2 * 1024 * 1024, 3) }]);
  await p.waitForTimeout(4000);
  await p.evaluate(() => { try { if (window.__vpDataSizePaint) window.__vpDataSizePaint(); } catch (e) {} });
  await p.waitForTimeout(1500);
  const out = await p.evaluate(() => ({
    line: (document.getElementById('dataSize') || {}).textContent || '',
    shelf: (document.getElementById('offlineCount432') || {}).textContent || '',
    own: window.__vpShelfBytes432 || 0,
  }));
  await ctx.close();
  return out;
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-storeline-'));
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
  try {
    // (a) the browser will not report: the app's own bytes are still named, and the line says what it cannot see
    const blind = await measure(browser, origin, true);
    assert.ok(blind.own >= 2000000, '(a) the shelf saved two megabytes the app can count: ' + JSON.stringify(blind));
    assert.ok(/saved files and frames: 2\.0 MB/.test(blind.line),
      '(a) the line names the bytes the app can count even when the browser will not report: ' + JSON.stringify(blind));
    assert.ok(blind.line.indexOf(CANNOT) >= 0,
      '(a) and it says the rest could not be read instead of reading as the whole total: ' + JSON.stringify(blind));
    console.log('(a) PASS - ' + blind.line);

    // (b) control: a working estimate keeps the line it always had
    const seeing = await measure(browser, origin, false);
    assert.ok(/saved files and frames: 2\.0 MB/.test(seeing.line), '(b) a working estimate names the saved bytes: ' + JSON.stringify(seeing));
    assert.ok(seeing.line.indexOf(CANNOT) < 0, '(b) and the line does not claim it could not read the browser: ' + JSON.stringify(seeing));
    console.log('(b) PASS - ' + seeing.line);
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 600)); process.exitCode = 1; });
