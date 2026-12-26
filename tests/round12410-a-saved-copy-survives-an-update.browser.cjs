// Run with: node tests/round-pending-a-saved-copy-survives-an-update.browser.cjs
//
// Worker 14, round 12410. A person saves a copy, the app updates, they come back: the copy must still be there and must
// still play. The shelf lives in IndexedDB (vp-offline-media432.v1) and the shell lives in the worker's cache, so a
// deploy that renames or versions either one would quietly take the person's saved copies with it - the same shape of
// loss the shell cache has already been caught doing twice (11304, 11323).
//
// Measured on a real https origin with a real worker: a copy is saved through the app's own shelf input, a new build is
// deployed and takes over, the person reloads and lands on the new build, and the saved copy is still listed and still
// plays - with the network cut as well, so nothing comes from the server.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();  // round 14657: the /tmp fixture this guard names, written if missing

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css', '.webm': 'video/webm' };
// Round 11942 (w2): this guard plays the clip, so it needs real video bytes and cannot invent them. It used to die on
// ENOENT; it now says what it needs and how to make it. Not a skip - a skip would hide the missing fixture again.
const CLIP = (() => {
  try { return fs.readFileSync('/tmp/clip.webm'); } catch (e) {
    console.error('FAIL this guard needs a real webm clip at /tmp/clip.webm, and nothing in this repository creates one. '
      + 'Make it with: sh scripts/make-clip.sh');
    process.exit(1);
  }
})();
const over = {};

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const name = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  if (name === '/clip.webm') { res.setHeader('content-type', 'video/webm'); res.setHeader('cache-control', 'no-store'); return res.end(CLIP); }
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

  // The build that arrives later: a new app script, and the worker's own bytes change so it reinstalls.
  const oldHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const oldBundle = (oldHtml.match(/app-1\.[0-9a-f]+\.js/) || [])[0];
  assert.ok(oldBundle, 'the live document must name an app script');
  const newBundleText = fs.readFileSync(path.join(root, oldBundle), 'utf8') + '\nwindow.__vpBuildMarker12410 = "B";\n';
  const newBundle = 'app-1.' + crypto.createHash('sha256').update(newBundleText).digest('hex').slice(0, 10) + '.js';
  const newHtml = oldHtml.split(oldBundle).join(newBundle);
  const newSw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8') + '\n// round 12410: a build that arrives after the copy was saved\n';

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
    assert.equal(await page.evaluate(() => window.__vpBuildMarker12410 || null), null, 'the page must start on the old build');

    // The person saves a copy.
    await page.setInputFiles('#offlineFiles432', '/tmp/clip.webm');
    await page.waitForFunction(() => {
      const b = document.querySelector('.offline-open432');
      return b && !b.disabled;
    }, null, { timeout: 60000, polling: 200 });
    const beforeUpdate = await page.evaluate(() => document.querySelectorAll('.offline-open432').length);
    assert.equal(beforeUpdate, 1, 'one copy must be on the shelf before the update');

    // The app updates, and the person comes back to it.
    over['/index.html'] = newHtml;
    over['/' + newBundle] = newBundleText;
    over['/sw.js'] = newSw;
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    const built = await page.evaluate(() => window.__vpBuildMarker12410 || null);
    assert.equal(built, 'B', 'the reload must land on the new build: ' + JSON.stringify({ built }));

    // The copy is still there, and it still plays - with the network down.
    await ctx.setOffline(true);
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
      return { t: v.currentTime, paused: v.paused, online: navigator.onLine, rows: document.querySelectorAll('.offline-open432').length, build: window.__vpBuildMarker12410 || null };
    });
    console.log('a saved copy survives an update: ' + JSON.stringify(played));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
