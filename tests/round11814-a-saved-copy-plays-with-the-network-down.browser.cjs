// Run with: node tests/round-pending-a-saved-copy-plays-with-the-network-down.browser.cjs
//
// Worker 14, round 11814. The offline shelf's whole reason to exist is that a copy saved from this device plays with no
// connection. The chip, its words and its enabled state have been measured (10502), but never the thing itself: does a
// saved copy, opened from the shelf after a reload with the network down, actually play?
//
// Measured on a real https origin with a real worker: the file is saved through the app's own shelf input, the network
// is cut, the page is reloaded (the worker serves the shell), the shelf's own "Open offline copy" chip is pressed, the
// person taps the picture, and the clock must run with nothing reaching the network.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();  // round 14657: the /tmp fixture this guard names, written if missing

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css', '.webm': 'video/webm' };
// Round 11941 (w2): this guard plays the clip, so it needs real video bytes and cannot invent them. It used to die on
// ENOENT; it now says what it needs and how to make it. Not a skip - a skip would hide the missing fixture again.
const CLIP = (() => {
  try { return fs.readFileSync('/tmp/clip.webm'); } catch (e) {
    console.error('FAIL this guard needs a real webm clip at /tmp/clip.webm, and nothing in this repository creates one. '
      + 'Make it with: sh scripts/make-clip.sh');
    process.exit(1);
  }
})();

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const name = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  if (name === '/clip.webm') { res.setHeader('content-type', 'video/webm'); res.setHeader('cache-control', 'no-store'); return res.end(CLIP); }
  try {
    const b = fs.readFileSync(path.join(root, name));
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
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost', '--autoplay-policy=no-user-gesture-required'],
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

    // Saved through the app's own shelf input.
    await page.setInputFiles('#offlineFiles432', '/tmp/clip.webm');
    await page.waitForFunction(() => {
      const b = document.querySelector('.offline-open432');
      return b && !b.disabled;
    }, null, { timeout: 60000, polling: 200 });

    // The network goes down, and the person comes back to the app.
    await ctx.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    const net = await page.evaluate(() => navigator.onLine);
    assert.equal(net, false, 'the measurement needs the network down');

    // The shelf's own chip, then the person taps the picture.
    await page.evaluate(() => { const d = document.getElementById('offlineShelf432'); if (d) d.open = true; });
    await page.waitForFunction(() => {
      const b = document.querySelector('.offline-open432');
      return b && !b.disabled;
    }, null, { timeout: 30000, polling: 200 });
    await page.evaluate(() => document.querySelector('.offline-open432').click());
    await page.waitForFunction(() => {
      const v = document.getElementById('lpVideo');
      return v && !v.hidden && v.readyState >= 2 && !!v.currentSrc;
    }, null, { timeout: 30000, polling: 100 });
    await page.click('#lpVideo', { position: { x: 120, y: 120 } });
    await page.waitForFunction(() => {
      const v = document.getElementById('lpVideo');
      return v && !v.paused && v.currentTime > 0.3;
    }, null, { timeout: 30000, polling: 100 });
    const played = await page.evaluate(() => {
      const v = document.getElementById('lpVideo');
      return { t: v.currentTime, paused: v.paused, online: navigator.onLine, src: (v.currentSrc || '').slice(0, 5) };
    });
    console.log('a saved copy plays with the network down: ' + JSON.stringify(played));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
