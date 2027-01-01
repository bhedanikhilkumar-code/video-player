// GUARD-BUDGET: 180 s
// Run with: node tests/round-pending-a-slow-repair-is-not-a-broken-one.browser.cjs
//
// Worker 14, round 13053. Measured before this round with /downloads/probe-repair-timeout2.cjs and probe-repair-timeout3.cjs: a server
// delaying every response by 9.9 s - under the worker's own 10 s per-fetch timeout, so every fetch succeeds - made the repair card say
// "Reload the app to activate the updated offline tools, then try again." at 20.4 s while the worker was fetching the whole time, and the
// readiness check then answered "Offline copy ready: 11/11 app files saved." The repair had finished. The card named a cause it never
// checked, sent the person to reload tools that were active, and stopped listening before it could take the sentence back.
//
// The page's 20 s deadline sits under the worker's own worst case: the shell (up to 10 s), then the scripts the page names (up to 10 s),
// then the writes. This test is that slow connection and nothing else - every fetch succeeds, only slowly - so a green here means a
// progressing repair is never told to reload.
//
// What the worker posts during those 20 s, measured rather than assumed: nothing the page can reset on. The card's message moves at 0.5 s
// ("Downloading and checking app files...") and then not again until the deadline fires - the worker's progress messages are only sent in
// the write loop, which begins after the fetches. That is why the deadline was raised instead of being made to reset on progress: a
// reset on messages that never arrive is a guard that can never fire.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
let slow = false;
const DELAY = 9900; // under the worker's 10 s per-fetch timeout: every fetch succeeds, slowly
let served = 0;
function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  const wait = slow ? DELAY : 0;
  if (wait) served++;
  setTimeout(() => {
    try {
      const b = fs.readFileSync(path.join(root, p));
      res.setHeader('content-type', TYPES[path.extname(p)] || 'application/octet-stream');
      res.setHeader('cache-control', 'no-cache');
      res.end(b);
    } catch (e) { res.statusCode = 404; res.end(); }
  }, wait);
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-slow-round-'));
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
  const context = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 780 } });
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
  const cardText = () => page.evaluate(() => (document.getElementById('offlineRepairMsg342') || {}).textContent.trim());
  const click = (id) => page.evaluate((i) => document.getElementById(i).click(), id);

  try {
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.evaluate(() => navigator.serviceWorker.register('/sw.js'));
    await page.evaluate(() => navigator.serviceWorker.ready);
    // The shell is registered by the worker, not by this line: wait for it to take the page over instead of
    // paying a flat two and a half seconds for it. Measured alone the guard needs about 105 s, most of it the
    // slow repair it is here to watch, so the budget above is the number the harness should hold it to.
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.waitForTimeout(600);
    await page.click('#helpHeading');
    await page.waitForFunction(() => document.getElementById('help-body').hidden === false, null, { timeout: 10000 });
    await page.waitForTimeout(300);

    // 1. The sentence itself: it exists and translates in the two languages that translate, it promises nothing, and the reload
    // sentence has no row left. English cannot prove either, because T() returns its key there whether a row exists or not.
    const NEW = 'This is taking longer than expected. The app may still finish saving; check the offline copy again in a minute.';
    const OLD = 'Reload the app to activate the updated offline tools, then try again.';
    assert.ok(!/\bwill\b/i.test(NEW), 'the sentence must not promise the finish: ' + JSON.stringify(NEW));
    assert.ok(!/reload/i.test(NEW), 'and must not send the person to reload: ' + JSON.stringify(NEW));
    const words = {};
    for (const lg of ['hi', 'gu']) {
      await page.locator('#langBtn').click();
      await page.waitForFunction(l => document.documentElement.lang === l, lg, { timeout: 15000 });
      await page.waitForTimeout(200);
      words[lg] = await page.evaluate(([n, o]) => ({ now: window.T(n), old: window.T(o) }), [NEW, OLD]);
      assert.notEqual(words[lg].now, NEW, 'the sentence must have its own row in ' + lg + ', not come back as the key');
      assert.equal(words[lg].old, OLD, 'and the reload sentence must have no row left in ' + lg + ': ' + JSON.stringify(words[lg].old));
    }
    // Back to English for the measurement, so the log reads in the language the sentences were written in.
    await page.locator('#langBtn').click();
    await page.waitForFunction(() => document.documentElement.lang === 'en', null, { timeout: 15000 });
    await page.waitForTimeout(200);

    // 2. The slow connection: every fetch succeeds, the repair takes about 21 s, and the card must not call that broken.
    const running = await page.evaluate(() => (document.querySelector('script[src*="app-1."]') || {}).getAttribute('src'));
    const dropped = await page.evaluate(async (b) => {
      const p = b.replace(/^\//, '');
      for (const k of await caches.keys()) {
        const c = await caches.open(k);
        const hit = (await c.keys()).filter(r => new URL(r.url).pathname === '/' + p)[0];
        if (hit) return { cache: k, path: '/' + p, ok: await c.delete(hit) };
      }
      return { cache: null, path: '/' + p, ok: false };
    }, running);
    assert.equal(dropped.ok, true, 'the instrument must actually remove the running bundle: ' + JSON.stringify(dropped));
    await page.evaluate(() => { document.getElementById('offlineRepair342').open = true; });
    slow = true;
    const t0 = Date.now();
    await click('offlineRepairBtn342');
    const seen = [];
    for (let i = 0; i < 140; i++) {
      await page.waitForTimeout(500);
      const m = await cardText();
      if (!seen.length || seen[seen.length - 1].m !== m) seen.push({ at: ((Date.now() - t0) / 1000).toFixed(1), m });
      if (/Offline repair finished|Could not|Reload/i.test(m || '')) break;
    }
    slow = false;
    const reloaded = seen.filter(s => /reload/i.test(s.m));
    assert.deepEqual(reloaded, [], 'a repair that is progressing must never be told to reload: ' + JSON.stringify(seen));
    const last = seen[seen.length - 1].m;
    assert.ok(/Offline repair finished/.test(last) && /11\/11 app files saved/.test(last), 'the slow repair must finish and say so: ' + JSON.stringify(seen));

    // 3. And the app agrees with the words: the copy is ready afterwards.
    await click('offlineCheckBtn');
    await page.waitForFunction(() => { const t = (document.getElementById('offlineCheckMsg') || {}).textContent || ''; return /^Offline copy ready/.test(t.trim()) || /^Offline copy incomplete/.test(t.trim()); }, null, { timeout: 20000 });
    const check = await page.evaluate(() => document.getElementById('offlineCheckMsg').textContent.trim());
    assert.ok(/^Offline copy ready: 11\/11 app files saved\./.test(check), 'the copy the card said it finished must read ready: ' + check);
    await page.locator('#offlineRepair342').screenshot({ path: '/downloads/slow-repair-run.png' });
    assert.deepEqual(errors, [], 'the page must run without errors: ' + errors.join(' | '));
    console.log('PASS sentence hi "' + words.hi.now.slice(0, 30) + '" gu "' + words.gu.now.slice(0, 30) + '" | slow repair ' + seen.map(s => s.at + 's ' + s.m.slice(0, 34)).join(' | ') + ' | ' + served + ' slow responses | check: ' + check.slice(0, 40));
  } finally {
    await browser.close().catch(() => {});
    try { server.close(); } catch (e) {}
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
