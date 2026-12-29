// Run with: node tests/round-11614-an-update-does-not-stop-the-playback.browser.cjs
//
// Worker 14, round 11614. sw.js calls skipWaiting in install and clients.claim on activate, so a deploy takes control
// of a page that is already open - including a page with a video playing on it. Nothing in the app reloads on
// controllerchange, but nobody has measured whether the person's playback survives the swap, and the whole point of an
// update arriving is that it stays invisible until the person reloads.
//
// Measured on a real https origin with a real worker and a real device file: a webm is opened through the app's own
// vpOpenFiles, it plays, a new worker is deployed and takes control, and the playback must keep going - same page, no
// reload, currentTime still advancing, not paused.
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
const over = {};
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

    // A device file, opened the way a person opens one: the app's own file input.
    await page.setInputFiles('input[type=file][multiple][accept="video/*,audio/*"]', '/tmp/clip.webm');
    await page.waitForFunction(() => {
      const v = document.getElementById('lpVideo');
      return v && !v.hidden && v.readyState >= 2 && !!v.currentSrc;
    }, null, { timeout: 30000, polling: 100 });
    // The person taps the picture to start it.
    await page.click('#lpVideo', { position: { x: 120, y: 120 } });
    await page.waitForFunction(() => {
      const v = document.getElementById('lpVideo');
      return v && !v.paused && v.currentTime > 0.3;
    }, null, { timeout: 30000, polling: 100 });
    const before = await page.evaluate(() => {
      const v = document.getElementById('lpVideo');
      window.__marker = 'still-here';
      window.__ctrl = 0;
      navigator.serviceWorker.addEventListener('controllerchange', () => { window.__ctrl = (window.__ctrl || 0) + 1; });
      return { t: v.currentTime, paused: v.paused };
    });

    // The update arrives while it plays: new worker bytes, skipWaiting, claim.
    const swOnDisk = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
    over['/sw.js'] = swOnDisk + '\n// round 11614: a deploy that arrives mid-playback\n';
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      await reg.update();
    });
    await page.waitForTimeout(4000);
    const after = await page.evaluate(() => {
      const v = document.getElementById('lpVideo');
      return { marker: window.__marker || null, ctrl: window.__ctrl || 0, t: v ? v.currentTime : null, paused: v ? v.paused : null };
    });
    assert.ok(after.ctrl >= 1, 'the update must really have arrived: no controller change was seen: ' + JSON.stringify(after));
    assert.equal(after.marker, 'still-here', 'an update must not reload the page under the person: ' + JSON.stringify(after));
    assert.equal(after.paused, false, 'playback must still be running after the update: ' + JSON.stringify({ before, after }));
    assert.ok(after.t > before.t, 'the clock must still be moving: ' + JSON.stringify({ before, after }));
    console.log('an update does not stop the playback: ' + JSON.stringify({ before, after }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
