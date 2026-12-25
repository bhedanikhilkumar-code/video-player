// Run with: xvfb-run -a node tests/round-pending-a-note-in-fullscreen-can-be-pressed.browser.cjs
//
// Worker 14, round 12552. The note 12528 raises now fires on a return to the front and every half hour, so it can appear
// over a video that is playing fullscreen. Measured before this round, with clip.webm playing and fullscreen entered from
// the app's own #fsBtn (element #frameBox): the note IS painted - screenshots show it on the picture with its Reload now
// chip - but the chip cannot be pressed. document.elementFromPoint at the chip's own centre returned "placeholder", the
// player's overlay inside the fullscreen element, and a real click on the chip timed out while the page kept running the
// bundle it was loaded with. The person sees Reload now on the film and tapping it does nothing.
//
// The repair, validated by hand on the live page before it was written: append #vpToast to document.fullscreenElement while
// fullscreen is active, and elementFromPoint at the chip's centre returns the chip itself, the click lands, and the page
// comes back running the new bundle. Playback is undisturbed (currentTime 4.9 -> 6.39 -> 7.92, paused only at the clip's
// end) and focus never moves (activeElement stayed BODY).
//
// This test drives both directions and both orders: a note raised BEFORE fullscreen starts must end up inside the
// fullscreen element, a note raised DURING fullscreen must already be inside, and leaving fullscreen must put it back where
// it came from. It asserts the hit test at the chip's own centre, not only the click, because that reading is what caught
// the defect and a click alone can pass on a lucky coordinate. It runs headed under Xvfb: headless Chrome does not paint or
// hit-test the fullscreen top layer the way a real window does.
//
// The guard, shown able to fail: with the placement call taken out of the paint path (notePlace12528() -> nothing) the note
// stays outside the fullscreen element and the run fails on the first hit-test assertion.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
const CLIP = fs.readFileSync('/tmp/clip.webm');
const READY = 'A new version is ready - reload the page to use it.';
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

const read = (page) => page.evaluate(() => {
  const t = document.getElementById('vpToast');
  const chip = t ? t.querySelector('button.vp-offer') : null;
  const box = chip ? chip.getBoundingClientRect() : null;
  const hit = box ? document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2) : null;
  const v = document.getElementById('lpVideo');
  return {
    fullscreen: document.fullscreenElement ? (document.fullscreenElement.id || document.fullscreenElement.tagName) : null,
    noteParent: t && t.parentNode ? (t.parentNode.id || t.parentNode.tagName) : null,
    noteText: t ? (t.textContent || '').trim() : '',
    chipBox: box ? { x: Math.round(box.left), y: Math.round(box.top), w: Math.round(box.width), h: Math.round(box.height) } : null,
    chipIsHit: !!chip && hit === chip,
    hitIs: hit ? (hit.id || hit.className || hit.tagName) : null,
    active: document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : null,
    video: v ? { t: Number(v.currentTime.toFixed(2)), paused: v.paused } : null,
  };
});

async function boot(page, origin) {
  await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
  await page.evaluate(() => navigator.serviceWorker.register('/sw.js'));
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
  await page.setInputFiles('input[type=file][multiple][accept="video/*,audio/*"]', '/tmp/clip.webm');
  await page.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && !v.hidden && v.readyState >= 2 && !!v.currentSrc; }, null, { timeout: 30000, polling: 100 });
  await page.click('#lpVideo', { position: { x: 120, y: 120 } });
  await page.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && !v.paused && v.currentTime > 0.3; }, null, { timeout: 30000, polling: 100 });
  return page.evaluate(() => document.querySelector('script[src*="app-1."]').getAttribute('src').replace(/^\//, ''));
}

// A deploy that names a different bundle, then the trigger the note uses: the person comes back to the front.
const bytes = new Map(); // a bundle served from the over map is not on disk
function bundleBytes(name) {
  if (bytes.has(name)) return bytes.get(name);
  const b = fs.readFileSync(path.join(root, name));
  bytes.set(name, b);
  return b;
}
let servedDoc = fs.readFileSync(path.join(root, 'index.html'), 'utf8'); // the document the site is serving, deploy by deploy
async function deployAndRaise(page, from, to) {
  assert.notEqual(servedDoc.indexOf(from), -1, 'the served document must name the bundle being replaced: ' + from);
  servedDoc = servedDoc.replace(from, to);
  over.set('/index.html', { type: 'text/html', body: servedDoc });
  const body = bundleBytes(from);
  bytes.set(to, body);
  over.set('/' + to, { type: 'application/javascript', body });
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForFunction((want) => {
    const t = document.getElementById('vpToast');
    return !!(t && !t.hidden && (t.textContent || '').indexOf(want) >= 0);
  }, READY, { timeout: 15000 });
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-note-fs-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = 'https://localhost:' + server.address().port;
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome', headless: false,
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
  const errors = [];

  try {
    // ---- A note raised BEFORE fullscreen starts ----
    const p1 = await context.newPage();
    p1.on('pageerror', e => errors.push(String(e)));
    const old1 = await boot(p1, origin);
    await deployAndRaise(p1, old1, 'app-1.deadbeef00.js');
    const before = await read(p1);
    assert.equal(before.noteParent, 'BODY', 'with no fullscreen the note lives where it always did: ' + JSON.stringify(before));
    assert.equal(before.chipIsHit, true, 'and its chip is the thing under its own centre: ' + JSON.stringify(before));

    await p1.click('#fsBtn');
    await p1.waitForFunction(() => !!document.fullscreenElement, null, { timeout: 10000 });
    await p1.waitForTimeout(400);
    const inside = await read(p1);
    assert.equal(inside.fullscreen, 'frameBox', 'the player is the fullscreen element: ' + JSON.stringify(inside));
    assert.equal(inside.noteParent, 'frameBox', 'a note already showing must move inside the fullscreen element: ' + JSON.stringify(inside));
    assert.equal(inside.chipIsHit, true, 'the chip must be what its own centre hits, not the player over it: ' + JSON.stringify(inside));
    assert.notEqual(inside.active, inside.chipBox ? 'vpToast' : '', 'sanity');
    const chipId = await p1.evaluate(() => { const c = document.querySelector('#vpToast button.vp-offer'); return c ? (c.id || c.className) : null; });
    assert.notEqual(inside.active, chipId, 'the note must not take focus from the player: ' + JSON.stringify(inside));
    assert.equal(inside.video.paused, false, 'playback must not stop: ' + JSON.stringify(inside));
    assert.ok(inside.video.t > before.video.t, 'playback must keep moving: ' + JSON.stringify({ before: before.video, inside: inside.video }));

    // Leaving fullscreen puts the note back where it came from.
    await p1.evaluate(() => document.exitFullscreen());
    await p1.waitForFunction(() => !document.fullscreenElement, null, { timeout: 10000 });
    await p1.waitForTimeout(400);
    const home = await read(p1);
    assert.equal(home.noteParent, 'BODY', 'leaving fullscreen must put the note back home: ' + JSON.stringify(home));
    assert.equal(home.chipIsHit, true, 'and the chip still answers where it sits: ' + JSON.stringify(home));

    // ---- A note raised DURING fullscreen ----
    const p2 = await context.newPage();
    p2.on('pageerror', e => errors.push(String(e)));
    const old2 = await boot(p2, origin);
    await p2.click('#fsBtn');
    await p2.waitForFunction(() => !!document.fullscreenElement, null, { timeout: 10000 });
    await p2.waitForTimeout(300);
    const playing = await read(p2);
    await deployAndRaise(p2, old2, 'app-1.deadbeef01.js');
    const during = await read(p2);
    assert.equal(during.noteParent, 'frameBox', 'a note raised while fullscreen must be inside it: ' + JSON.stringify(during));
    assert.equal(during.chipIsHit, true, 'and its chip must be the thing under its own centre: ' + JSON.stringify(during));
    assert.notEqual(during.active, chipId, 'the note must not take focus: ' + JSON.stringify(during));
    assert.equal(during.video.paused, false, 'playback must not stop for the note: ' + JSON.stringify(during));
    assert.ok(during.video.t > playing.video.t, 'playback must keep moving while the note is up: ' + JSON.stringify({ playing: playing.video, during: during.video }));

    // The chip does what it says, from inside fullscreen.
    await p2.click('#vpToast button.vp-offer', { timeout: 8000 });
    // The chip reloads the page, so wait for the document that names the new build, not for a flag the old page already had.
    await p2.waitForFunction(() => {
      const el = document.querySelector('script[src*="app-1."]');
      return !!(el && (el.getAttribute('src') || '').indexOf('deadbeef01') >= 0 && window.__vpMainOk325 === true);
    }, null, { timeout: 60000 });
    await p2.waitForTimeout(800);
    const after = await p2.evaluate(() => (document.querySelector('script[src*="app-1."]') || {}).getAttribute('src'));
    assert.equal(String(after).replace(/^\//, ''), 'app-1.deadbeef01.js', 'pressing the chip in fullscreen must load the new build: ' + after);

    assert.deepEqual(errors, [], 'no page errors: ' + errors.join(' | '));
    console.log('PASS a note in fullscreen can be pressed: note before fullscreen moved inside, note during fullscreen inside, chip hit-tests to itself both times, playback never stopped, focus never moved, leaving fullscreen restored it home, and the press loaded app-1.deadbeef01.js');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(e => { console.error('FAIL ' + (e && e.message ? e.message : e)); process.exit(1); });
