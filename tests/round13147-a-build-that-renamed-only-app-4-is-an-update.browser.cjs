// Round 13147 (worker 14): a build that renamed only one bundle is still an update.
//
// Worker 14. The update check decides "newer" by comparing ONE script name - the app-1 bundle - between the document the
// site serves and the one this page runs. The document names five separately content-hashed bundles, and builds rename
// them one at a time: round 13077 (2ec93023) renamed only app-4 and left app-1 byte for byte the same, and round 12963
// (3216f275) renamed only app-5. On a build like that the check compares the one name that did not change, so the chip
// answers "You have the latest version." while the site serves a different app-4, and the note for a page left open is
// never raised.
//
// Run with: node tests/round13147-a-build-that-renamed-only-app-4-is-an-update.browser.cjs
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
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

const READY = 'A new version is ready - reload the page to use it.';
const LATEST = 'You have the latest version.';
const RELOAD_CHIP = 'Reload now';

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-app4g-'));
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
      // The first-visit "Saved for offline use" note would sit in the toast line and hide whether this round's note
      // was raised at all; it is a fact about a first visit, not about an update.
      localStorage.setItem('vp-offline-told.v1', '1');
    } catch (e) {}
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));

  const running = () => page.evaluate(() => Array.prototype.map.call(document.querySelectorAll('script[src*="app-"]'), s => (s.getAttribute('src') || '').replace(/^\//, '')));
  const note = () => page.evaluate(() => {
    const t = document.getElementById('vpToast');
    if (!t) return { text: '', shown: false, chips: [] };
    const box = t.getBoundingClientRect();
    return { text: (t.textContent || '').trim(), shown: !t.hidden && box.height > 0 && box.width > 0, chips: Array.prototype.map.call(t.querySelectorAll('button.vp-offer'), b => (b.textContent || '').trim()) };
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

    // The parser has not necessarily reached the last bundle when the app says it is up; the set is the subject here, so
    // wait for the page's own script tags to be in the DOM before reading it.
    await page.waitForFunction(() => !!document.querySelector('script[src*="app-4."]'), null, { timeout: 60000 });
    const liveNames = await running();
    const old4 = liveNames.filter(n => n.indexOf('app-4.') === 0)[0];
    const old1 = liveNames.filter(n => n.indexOf('app-1.') === 0)[0];
    assert.match(old4, /^app-4\.[0-9a-f]+\.js$/, 'the page must be running a named app-4: ' + JSON.stringify(liveNames));
    const body4New = fs.readFileSync(path.join(root, old4), 'utf8') + '\nwindow.__vpBuildMarker4 = "B";\n';
    const new4 = 'app-4.' + crypto.createHash('sha256').update(body4New).digest('hex').slice(0, 10) + '.js';
    const doc = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(old4, new4);
    assert.notEqual(doc.indexOf(new4), -1, 'the deployed document must name the new app-4');
    assert.equal((doc.match(/app-1\.[0-9a-f]+\.js/) || [])[0], old1, 'this deploy must leave app-1 alone: that is the case the check has to survive');

    const checkingText = await page.evaluate(() => (typeof T === 'function' ? T('Checking for an update...') : 'Checking for an update...'));
    async function press() {
      await page.evaluate(() => { const m = document.getElementById('updateCheckMsg'); if (m) m.textContent = ''; document.getElementById('updateCheckBtn').click(); });
      await page.waitForFunction((checking) => {
        const m = document.getElementById('updateCheckMsg');
        return m && m.textContent && m.textContent !== checking;
      }, checkingText, { timeout: 40000, polling: 200 });
      return page.evaluate(() => document.getElementById('updateCheckMsg').textContent);
    }

    // 1. Nothing deployed: the same press must still say the app is current. A fix that answered "new version ready" for
    // everything would be worthless, and this is the assertion that catches it.
    const same = await press();
    assert.equal(same, LATEST, 'a check with nothing new must say the app is current; the chip said ' + JSON.stringify(same));

    // 2. The deploy: only app-4 is renamed, app-1 and sw.js untouched - round 13077's shape.
    over.set('/index.html', { type: 'text/html', body: doc });
    over.set('/' + new4, { type: 'application/javascript', body: body4New });
    assert.deepEqual((await running()).filter(n => n.indexOf('app-4.') === 0), [old4], 'the deploy alone must not change the running bundle');

    // 3. The chip's own answer for that build. It is asked before the note is raised, because a chip pressed while the
    // note is up hands the press to the note's offer instead of writing its own sentence.
    const said = await press();
    assert.equal(said, READY, 'a build that renamed only app-4 is an update the person can take; the chip said ' + JSON.stringify(said));

    // 4. A page left open across it: the person comes back to the tab and is told, in the app's own sentence, with the
    // one chip that takes it.
    await leaveAndReturn();
    await page.waitForFunction((want) => {
      const t = document.getElementById('vpToast');
      return !!(t && !t.hidden && (t.textContent || '').indexOf(want) >= 0);
    }, READY, { timeout: 15000 }).catch((e) => { throw new Error('round13147: the note telling the page a build that renamed only app-4 is ready never appeared: ' + e.message); });
    const told = await note();
    assert.notEqual(told.text.indexOf(READY), -1, 'a build that renamed only app-4 is a new build the person can take; the page was told ' + JSON.stringify(told));
    assert.deepEqual(told.chips, [RELOAD_CHIP], 'the note must offer exactly the one reload chip: ' + JSON.stringify(told));

    // 5. The promise the note and the chip just made is real: the reload hands them the new app-4.
    await page.evaluate(() => { const b = document.querySelector('#vpToast button.vp-offer'); if (b) b.click(); });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.waitForFunction((want) => Array.prototype.some.call(document.querySelectorAll('script[src]'), s => (s.getAttribute('src') || '').indexOf(want) >= 0), new4, { timeout: 60000 }).catch((e) => { throw new Error('round13147-a-build-that-renamed-only-app-4-is-an-update: the page never loaded a script whose name carries the new app-4 build within its timeout - the update this guard is about is that tag, so a timeout here is the finding, not a slow box: ' + e.message); });
    const after = await running();
    assert.ok(after.indexOf(new4) >= 0, 'the reload the note promised must serve the new app-4: ' + JSON.stringify(after));
    await page.waitForFunction(() => window.__vpBuildMarker4 === 'B', null, { timeout: 30000 }).catch((e) => { throw new Error('round13147-a-build-that-renamed-only-app-4-is-an-update: the page never reported the second build marker within its timeout - the update this guard reads next turns on that marker, so a timeout here is the finding, not a slow box: ' + e.message); });
    assert.equal(await page.evaluate(() => window.__vpBuildMarker4 || null), 'B', 'the reloaded page must be running the new app-4 code');
    // And the read-back must not claim the reload failed: the build really arrived. The read-back speaks 1.2 s after the
    // page's load event, so the check waits for load first - a check that ran before it would pass whatever the code did.
    await page.waitForFunction(() => document.readyState === 'complete', null, { timeout: 60000 }).catch((e) => { throw new Error('round13147-a-build-that-renamed-only-app-4-is-an-update: the page never finished loading within its timeout - the state this guard measures below is a page that is still loading, so a timeout here is the finding, not a slow box: ' + (e && e.message ? e.message : e)); });
    await page.waitForTimeout(1600);
    const back = await note();
    assert.equal(back.text.indexOf('Could not reach the server.'), -1, 'a reload that delivered the build must not be reported as a failure: ' + JSON.stringify(back));

    assert.deepEqual(errors, [], 'no page errors: ' + errors.join(' | '));
    console.log('a build that renamed only app-4 is an update: ' + JSON.stringify({ same, said, told: told.text, after }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
