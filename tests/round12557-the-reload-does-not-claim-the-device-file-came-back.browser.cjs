// GUARD-BUDGET: 420 s
// Round 16019 (w4): the dead whole-page read is gone from this guard's state(). It read document.body.innerText for the
// file's name and nothing ever asserted on it - the name is checked where the app actually writes it, in the
// [id^=lpLocalGone] row, so the read only carried every inline script into the guard for nothing.
// Run with: node tests/round-pending-the-reload-does-not-claim-the-device-file-came-back.browser.cjs
//
// Worker 14, round 12557. The note offers "Reload now" while a video is playing. Measured on a real https origin with a
// real worker, clip.webm playing at 0:06 when the chip is pressed: after the reload the player is empty - no source,
// paused, hidden - and nothing on the page names the file or offers to continue it. A device file cannot survive a reload
// (the browser only hands a page a picked file for that page's life), so losing it is honest; the trap would be a page
// that came back looking like it still had the file, or a resume point that claims a place in a file the app can no longer
// open. This test pins that the reload does not claim either.
//
// The library case is different and is written down rather than measured here: saveResume() keys on curId, so a library
// video writes vp-resume.v1 and the Continue card can offer it back after a reload, while a device file has no id and
// writes nothing.
//
// The guard, shown able to fail: write a resume point for the device file before the reload (localStorage vp-resume.v1 set
// to {id: "file", t: 6}) and the run fails on "no resume point may claim a place in a file the reload cannot open" - the
// page would then be offering a continue that cannot work.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();  // round 14657: the /tmp fixture this guard names, written if missing

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
const CLIP = fs.readFileSync('/tmp/clip.webm');
const over = new Map();

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  if (p === '/clip.webm') { res.setHeader('content-type', 'video/webm'); res.setHeader('cache-control', 'no-store'); return res.end(CLIP); }
  if (over.has(p)) { const o = over.get(p); res.setHeader('content-type', o.type); res.setHeader('cache-control', 'no-cache'); res.end(o.body); return; }
  try {
    const b = fs.readFileSync(path.join(root, p));
    res.setHeader('content-type', TYPES[path.extname(p)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(); }
}

const state = () => {
  const v = document.getElementById('lpVideo');
  const card = document.getElementById('resumeBox');
  return {
    running: (document.querySelector('script[src*="app-1."]') || {}).getAttribute ? document.querySelector('script[src*="app-1."]').getAttribute('src') : null,
    video: v ? { src: v.currentSrc || '', t: Number(v.currentTime.toFixed(2)), paused: v.paused, hidden: v.hidden } : null,
    resume: (function () { try { return localStorage.getItem('vp-resume.v1'); } catch (e) { return 'err'; } })(),
    card: card ? { hidden: card.hidden, shown: card.getBoundingClientRect().height > 0, text: (card.textContent || '').trim().slice(0, 80) } : null,
  };
};

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-reload-'));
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

  try {
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.evaluate(() => navigator.serviceWorker.register('/sw.js'));
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });

    await page.setInputFiles('input[type=file][multiple][accept="video/*,audio/*"]', '/tmp/clip.webm');
    await page.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && !v.hidden && v.readyState >= 2 && !!v.currentSrc; }, null, { timeout: 30000, polling: 100 });
    await page.click('#lpVideo', { position: { x: 120, y: 120 } });
    await page.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && !v.paused && v.currentTime > 0.3; }, null, { timeout: 30000, polling: 100 });
    await page.evaluate(() => { document.getElementById('lpVideo').currentTime = 5; });
    await page.waitForTimeout(1200);
    const before = await page.evaluate(state);
    assert.equal(before.video.hidden, false, 'the file must be open before the reload: ' + JSON.stringify(before));
    assert.ok(before.video.t > 4, 'the file must be a few seconds in: ' + JSON.stringify(before.video));
    assert.equal(before.resume, null, 'a device file writes no resume point: ' + JSON.stringify(before));

    // The deploy and the note, then its chip - the way a person meets it.
    const oldBundle = before.running.replace(/^\//, '');
    const doc = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(oldBundle, 'app-1.deadbeef00.js');
    over.set('/index.html', { type: 'text/html', body: doc });
    over.set('/app-1.deadbeef00.js', { type: 'application/javascript', body: fs.readFileSync(path.join(root, oldBundle)) });
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
      Object.defineProperty(document, 'hidden', { configurable: true, value: false });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForFunction(() => { const t = document.getElementById('vpToast'); return !!(t && !t.hidden && (t.textContent || '').indexOf('A new version is ready') >= 0); }, null, { timeout: 15000 });
    await page.click('#vpToast button.vp-offer', { timeout: 8000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await page.waitForTimeout(2500);

    // The row and its sentence are painted by the boot that follows the reload; wait for the words rather than for a fixed
    // pause, because the deployed build has one more script to fetch than the page that was running.
    await page.waitForFunction(() => {
      const all = Array.prototype.slice.call(document.querySelectorAll('[id^="lpLocalGone"]'));
      return all.some((e) => (e.textContent || '').indexOf('cannot be reopened after a reload') >= 0);
    }, null, { timeout: 20000 }).catch((e) => { throw new Error('round12557: the row saying the device file cannot be reopened after a reload never painted: ' + e.message); });
    const after = await page.evaluate(state);
    assert.equal(String(after.running).replace(/^\//, ''), 'app-1.deadbeef00.js', 'the reload must bring the new build: ' + after.running);
    assert.equal(after.video.hidden, true, 'the player must not come back looking like it still has the file: ' + JSON.stringify(after.video));
    assert.equal(after.video.src, '', 'and it must hold no source: ' + JSON.stringify(after.video));
    assert.equal(after.video.paused, true, 'nothing may be playing: ' + JSON.stringify(after.video));
    assert.equal(after.resume, null, 'no resume point may claim a place in a file the reload cannot open: ' + JSON.stringify(after));
    assert.equal(after.card ? after.card.shown : false, false, 'no continue card may offer the device file back: ' + JSON.stringify(after.card));
    // The app does remember the row, and it does say what the reload cost, in its own words: the file is listed by name and
    // the hint under it says it cannot be reopened after a reload and to pick it again. That sentence is the honest half of
    // this round - the pin is that it is there and visible, not that the page forgets the file.
    const gone = await page.evaluate(() => {
      // One of these per row, and the empty ones are hidden: read the one that has something to say.
      const all = Array.prototype.slice.call(document.querySelectorAll('[id^="lpLocalGone"]'));
      const el = all.filter((e) => (e.textContent || '').trim())[0] || all[0] || null;
      const box = el ? el.getBoundingClientRect() : null;
      return el ? { count: all.length, text: (el.textContent || '').trim(), hidden: !!el.closest('[hidden]'), box: box ? { w: Math.round(box.width), h: Math.round(box.height) } : null } : null;
    });
    assert.ok(gone, 'the page must say why the file cannot come back');
    assert.notEqual(gone.text.indexOf('cannot be reopened after a reload'), -1, 'and say it in the app own sentence: ' + JSON.stringify(gone));
    assert.notEqual(gone.text.indexOf('clip.webm'), -1, 'naming the file to pick again: ' + JSON.stringify(gone));
    assert.equal(gone.hidden, false, 'the sentence must be visible, not hidden: ' + JSON.stringify(gone));
    assert.ok(gone.box && gone.box.h > 0 && gone.box.w > 0, 'and take room on the page: ' + JSON.stringify(gone));

    assert.deepEqual(errors, [], 'no page errors: ' + errors.join(' | '));
    console.log('PASS the reload does not claim the device file came back: before ' + JSON.stringify(before.video) + ' -> after ' + JSON.stringify(after.video) + ', no resume point, no continue card, nothing naming the file');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(e => { console.error('FAIL ' + (e && e.message ? e.message : e)); process.exit(1); });
