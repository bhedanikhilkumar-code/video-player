// Run with: node tests/round-pending-an-update-does-not-reset-a-library-video.browser.cjs
//
// Worker 14, round 11815. Round 11614 measured an update arriving mid-playback for a device file, which plays in the
// app's own <video> (#lpVideo). A library video is a different player: an iframe embed the app drives by postMessage,
// holding the id, the duration and the position in its own state. The worker takes control of the page the same way, so
// the same question has to be asked of this player: does an update arriving while a library video is open reset it?
//
// Measured on a real https origin with a real worker, using tests/fake-saved-video.cjs so the video has a duration the
// test chooses and the app reads it through the real postMessage path: a library video is open at a known duration, a
// new worker is deployed and takes control, and the player must still be there and still answering - no reload, the
// duration unchanged, and a seek the person makes afterwards still lands.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
const fakeSavedVideo = require('./fake-saved-video.cjs');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css', '.webm': 'video/webm' };
const over = {};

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

    // A library video, duration the test chooses, read by the app through the embed's own messages.
    await fakeSavedVideo({ p: page, duration: 100, start: 0 });
    await page.waitForFunction(() => Number(document.getElementById('seek').max) === 100, null, { timeout: 15000, polling: 100 });
    const before = await page.evaluate(() => {
      const s = document.getElementById('seek');
      window.__marker = 'still-here';
      window.__ctrl = 0;
      navigator.serviceWorker.addEventListener('controllerchange', () => { window.__ctrl = (window.__ctrl || 0) + 1; });
      return { max: Number(s.max), frames: document.querySelectorAll('iframe').length };
    });
    assert.equal(before.max, 100, 'the app must have read the duration the player reported: ' + JSON.stringify(before));
    assert.ok(before.frames >= 1, 'the library video must be open in an embed: ' + JSON.stringify(before));

    // The update arrives while it is open.
    const swOnDisk = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
    over['/sw.js'] = swOnDisk + '\n// round 11815: a deploy that arrives with a library video open\n';
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      await reg.update();
    });
    await page.waitForTimeout(4000);

    const after = await page.evaluate(() => ({
      marker: window.__marker || null,
      ctrl: window.__ctrl || 0,
      max: Number(document.getElementById('seek').max),
      frames: document.querySelectorAll('iframe').length,
    }));
    assert.ok(after.ctrl >= 1, 'the update must really have arrived: no controller change was seen: ' + JSON.stringify(after));
    assert.equal(after.marker, 'still-here', 'an update must not reload the page under the person: ' + JSON.stringify(after));
    assert.equal(after.max, 100, 'the open library video must keep its duration: ' + JSON.stringify(after));
    assert.ok(after.frames >= 1, 'the library video must still be open: ' + JSON.stringify(after));

    // And the player still answers the person: a seek lands.
    await page.evaluate(() => {
      const s = document.getElementById('seek');
      s.value = 90;
      s.dispatchEvent(new Event('input', { bubbles: true }));
      s.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await page.waitForTimeout(800);
    const label = await page.evaluate(() => {
      const el = document.getElementById('timeLabel');
      return el ? el.textContent : null;
    });
    assert.ok(label && /1:30/.test(label), 'a seek after the update must still reach the player: ' + JSON.stringify({ label }));
    console.log('an update does not reset a library video: ' + JSON.stringify({ before, after, label }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
