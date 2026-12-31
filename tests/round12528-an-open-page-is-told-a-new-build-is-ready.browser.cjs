// Run with: node tests/round12528-an-open-page-is-told-a-new-build-is-ready.browser.cjs
//
// Worker 14, round 12528. Measured before this round on a real https origin with a real worker
// (scripts/prep-update-open.cjs, the same instrument this test uses): a deploy that names a new app-1 bundle leaves sw.js
// byte for byte the same, and no build in this repo ever changes sw.js. So the browser reported no new worker -
// registration.installing and registration.waiting stayed null for the whole twenty seconds the page was watched - the
// page kept running the bundle it was loaded with, and nothing appeared on it. The only surface that answered was the
// "Check for updates" chip, and only when a person pressed it. The controllerchange note the app already owns ("A new
// version is ready - reload the page to use it.") can never fire for such a build, because it waits for a worker that
// never installs.
//
// What this test pins: a page left open across a deploy, brought back to the front, is told in the app's own words and
// offers the chip that reloads. It must not reload by itself - a reload in the middle of a video is the interruption the
// note exists to avoid - so the test also holds the page still for two and a half seconds after the note and reads the
// bundle it is running.
//
// The instrument for the return to the tab: headless Chrome keeps every page visible, so document.hidden is set and a
// visibilitychange dispatched, which is exactly what a real tab switch hands the app (round 10746 and round 7554 do the
// same). The deploy is served from the test's own over map: a document naming a different bundle plus that bundle's
// bytes, which is what a build does.
//
// The guard, shown able to fail: with the check's "the site serves a newer bundle" comparison forced off
// (served !== running() -> false) the page is never told, and the test stops on the first assertion - the note never
// appears. Measured, that mutation in the file and on the path this test drives.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
const READY = 'A new version is ready - reload the page to use it.';
const RELOAD_CHIP = 'Reload now';
const NEW_BUNDLE = 'app-1.deadbeef00.js';
const over = new Map();

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  if (over.has(p)) {
    const o = over.get(p);
    res.setHeader('content-type', o.type);
    res.setHeader('cache-control', 'no-cache');
    res.end(o.body);
    return;
  }
  try {
    const b = fs.readFileSync(path.join(root, p));
    res.setHeader('content-type', TYPES[path.extname(p)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(); }
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-12528-'));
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
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
      // The first-visit "Saved for offline use" note would sit in the toast line and hide whether this round's note
      // was raised at all; it is a fact about a first visit, not about an update, so the test starts past it.
      localStorage.setItem('vp-offline-told.v1', '1');
    } catch (e) {}
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));

  const running = () => page.evaluate(() => {
    const el = document.querySelector('script[src*="app-1."]');
    return el ? (el.getAttribute('src') || '').replace(/^\//, '') : '';
  });
  const note = () => page.evaluate(() => {
    const t = document.getElementById('vpToast');
    if (!t) return { text: '', shown: false, chips: [] };
    const box = t.getBoundingClientRect();
    return {
      text: (t.textContent || '').trim(),
      shown: !t.hidden && box.height > 0 && box.width > 0,
      chips: Array.prototype.map.call(t.querySelectorAll('button.vp-offer'), b => (b.textContent || '').trim()),
    };
  });
  const leaveAndReturn = () => page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    document.dispatchEvent(new Event('visibilitychange'));
  });

  try {
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.evaluate(() => navigator.serviceWorker.register('/sw.js'));
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.waitForTimeout(800);

    const oldBundle = await running();
    assert.match(oldBundle, /^app-1\.[0-9a-f]+\.js$/, 'the page must be running a named bundle: ' + oldBundle);
    const before = await note();
    assert.equal(before.text.indexOf(READY), -1, 'nothing may claim an update before there is one: ' + JSON.stringify(before));

    // The deploy: a document that names a different bundle, and that bundle served. sw.js is untouched, which is what
    // every build in this repo does - the worker names no hashes.
    const doc = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(oldBundle, NEW_BUNDLE);
    assert.notEqual(doc.indexOf(NEW_BUNDLE), -1, 'the deployed document must name the new bundle');
    over.set('/index.html', { type: 'text/html', body: doc });
    over.set('/' + NEW_BUNDLE, { type: 'application/javascript', body: fs.readFileSync(path.join(root, oldBundle)) });

    // The page is still running the old build; the person comes back to the tab.
    assert.equal(await running(), oldBundle, 'the deploy alone must not change the running bundle');
    await leaveAndReturn();
    await page.waitForFunction((want) => {
      const t = document.getElementById('vpToast');
      return !!(t && !t.hidden && (t.textContent || '').indexOf(want) >= 0);
    }, READY, { timeout: 15000 }).catch((e) => { throw new Error('round12528: the note telling an open page a new build is ready never appeared: ' + e.message); });

    const told = await note();
    assert.notEqual(told.text.indexOf(READY), -1, 'the page must be told a new build is ready, in the app\'s own sentence: ' + JSON.stringify(told));
    assert.equal(told.shown, true, 'the note must be on screen, not just in the page: ' + JSON.stringify(told));
    assert.deepEqual(told.chips, [RELOAD_CHIP], 'the note must offer exactly the one reload chip: ' + JSON.stringify(told));

    // It must not reload itself: the bundle it is running is still the old one after the note has been read.
    await page.waitForTimeout(2500);
    assert.equal(await running(), oldBundle, 'the page must not reload on its own');
    assert.equal(await page.evaluate(() => window.__vpMainOk325 === true), true, 'the app must still be running, not reloaded');

    // A second return to the tab must not stack a second note or a second chip.
    await leaveAndReturn();
    await page.waitForTimeout(1500);
    const again = await note();
    assert.deepEqual(again.chips, [RELOAD_CHIP], 'the note must not be raised twice: ' + JSON.stringify(again));

    // The chip does what it says.
    await page.locator('#vpToast button.vp-offer', { hasText: RELOAD_CHIP }).first().click();
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await page.waitForTimeout(1200);
    assert.equal(await running(), NEW_BUNDLE, 'the reload chip must load the new build');

    assert.deepEqual(errors, [], 'no page errors: ' + errors.join(' | '));
    console.log('PASS an open page is told a new build is ready: ' + oldBundle + ' -> ' + NEW_BUNDLE +
      ' (note shown, one Reload now chip, no reload of its own, chip loads the new bundle)');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(e => { console.error('FAIL ' + (e && e.message ? e.message : e)); process.exit(1); });
