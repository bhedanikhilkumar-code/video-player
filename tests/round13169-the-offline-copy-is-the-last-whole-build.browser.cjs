// GUARD-BUDGET: 120 s - measured 85.0 s total on tip 78058bee3 (2026-12-24): case 1 bad wifi 38.9 s, case 2 good
// wifi 22.3 s, case 3 heal 23.4 s. Nine real app boots, three per case, each waiting for the app's ready flag, the
// worker's controller and a settle. The three promises this file measures - a stalled update leaves the last whole
// build and that build still opens, two updates in a row do not grow the cache, and one good load heals a broken
// device - do not fit in the 60 s default, and cutting cases would cut measurement rather than cost.
// Round 13169 (worker 14): the offline copy is the last WHOLE build, never a document that names a bundle the device
// does not have.
//
// The defect, measured on the tip before this round: the worker's navigation branch cached a new document the moment it
// arrived and then deleted every app script that document did not name, while the new bundle was only fetched by the page
// afterwards. A deploy on bad wifi - the new bundle request accepted and never answered - therefore left the device with
// a document naming a bundle it did not hold, and no bundle at all: the offline copy was dead, and stayed dead until a
// good online load happened to repair it.
//
// The instrument trap this file avoids: Playwright's setOffline does NOT stop the worker's own fetches (round 12657
// measured it). "No connection" here is the server closed, which is dead for the page and the worker alike.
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

const oldHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const bundleA = (oldHtml.match(/app-1\.[0-9a-f]+\.js/) || [])[0];
const bodyA = fs.readFileSync(path.join(root, bundleA), 'utf8');
const makeBundle = (mark) => 'app-1.' + crypto.createHash('sha1').update(bodyA + '\nwindow.' + mark + ' = 1;\n').digest('hex').slice(0, 10) + '.js';
const bundleB = makeBundle('__vpBuildB');
const bundleC = makeBundle('__vpBuildC');
const htmlOf = (name) => oldHtml.split(bundleA).join(name);
// The count the guard holds the cache to: exactly the app scripts the document names, no more.
const NAMED_COUNT = (oldHtml.match(/<script src="app-[1-5]\.[0-9a-f]+\.js"/g) || []).length;

async function withOrigin(fn) {
  const over = new Map(), hang = new Set();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-13169-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const p = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
    if (hang.has(p)) return; // accepted and never answered: bad wifi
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
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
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
      localStorage.setItem('vp-offline-told.v1', '1');
    } catch (e) {}
  });
  const errors = [];
  ctx.on('page', (p) => p.on('pageerror', (e) => errors.push((p.url() || 'blank').replace(/^https:\/\/[^/]+/, '') + ' :: ' + String(e))));
  const kill = () => { try { server.closeAllConnections(); } catch (e) {} try { server.close(); } catch (e) {} };
  try {
    await fn({ origin, over, hang, ctx, kill, errors });
  } finally {
    kill();
    await browser.close().catch(() => {});
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

const cacheState = (page) => page.evaluate(async () => {
  const keys = await caches.keys();
  const shell = keys.filter((k) => k.indexOf('vp-shell-') === 0)[0];
  const out = { shell: shell || null, names: null, scripts: [] };
  if (!shell) return out;
  const c = await caches.open(shell);
  const reqs = await c.keys();
  out.scripts = reqs.map((r) => new URL(r.url).pathname).filter((p) => /^\/app-[^\/]+\.js$/.test(p)).sort();
  const home = await c.match('/');
  if (home) { const t = await home.clone().text(); out.names = ((t.match(/app-1\.[0-9a-f]+\.js/) || [])[0]) || null; }
  return out;
});

const running = (page) => page.evaluate(() => ({ booted: !!window.__vpMainOk325, scripts: Array.prototype.map.call(document.querySelectorAll('script[src*="app-"]'), (s) => (s.getAttribute('src') || '').replace(/^\//, '')) }));

async function openApp(origin, ctx) {
  const page = await ctx.newPage();
  await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
  await page.evaluate(() => navigator.serviceWorker.register('/sw.js'));
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
  await page.waitForTimeout(1200);
  return page;
}

async function openOffline(origin, ctx) {
  const page = await ctx.newPage();
  await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(2500);
  const out = await running(page);
  await page.close().catch(() => {});
  return out;
}

(async () => {
  // ---- 1. bad wifi: the stalled update must leave the last whole build in place, and it must open ---------------------
  await withOrigin(async ({ origin, over, hang, ctx, kill, errors }) => {
    const page = await openApp(origin, ctx);
    const before = await cacheState(page);
    assert.equal(before.names, bundleA, 'the copy starts on build A: ' + JSON.stringify(before));
    assert.ok(before.scripts.indexOf('/' + bundleA) >= 0, 'and holds A: ' + JSON.stringify(before.scripts));

    over.set('/index.html', { type: 'text/html', body: htmlOf(bundleB) });
    hang.add('/' + bundleB);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(1500);
    const stalled = await cacheState(page);
    assert.equal(stalled.names, bundleA, 'a document whose bundle cannot be fetched must not replace the cached one: ' + JSON.stringify(stalled));
    assert.ok(stalled.scripts.indexOf('/' + bundleA) >= 0, 'and the bundle the cached document names is still here: ' + JSON.stringify(stalled.scripts));

    kill();
    await page.waitForTimeout(300);
    // The stalled page is expected to be broken - its document arrived and its bundle never did - so close it and start
    // the error check fresh for the copy a person actually opens.
    await page.waitForTimeout(400);
    await page.close().catch(() => {});
    errors.length = 0;
    const offline = await openOffline(origin, ctx);
    assert.equal(offline.booted, true, 'a person who lost the connection mid-update must still have a working app, on the last whole build: ' + JSON.stringify(offline));
    assert.ok(offline.scripts.indexOf(bundleA) >= 0, 'and it must be running the build the cache holds: ' + JSON.stringify(offline.scripts));
    assert.deepEqual(errors, [], 'no page errors: ' + errors.join(' | '));
    console.log('1 bad wifi : cached ' + JSON.stringify(stalled.scripts) + ' -> opened offline with ' + JSON.stringify(offline.scripts));
  });

  // ---- 2. good wifi: the update still lands, and the cache holds exactly the scripts the document names ---------------
  await withOrigin(async ({ origin, over, ctx, kill, errors }) => {
    const page = await openApp(origin, ctx);
    over.set('/index.html', { type: 'text/html', body: htmlOf(bundleB) });
    over.set('/' + bundleB, { type: 'application/javascript', body: bodyA + '\nwindow.__vpBuildB = 1;\n' });
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await page.waitForTimeout(1200);
    const afterB = await cacheState(page);
    assert.equal(afterB.names, bundleB, 'a good connection takes the update: ' + JSON.stringify(afterB));
    assert.ok(afterB.scripts.indexOf('/' + bundleB) >= 0, 'and caches the bundle it names: ' + JSON.stringify(afterB.scripts));
    // The count, named: the cache holds exactly the app scripts the document declares - no leftovers from the build it
    // replaced, and no growth from update to update. A worker that never cleans would pass every other assertion here.
    assert.equal(afterB.scripts.length, NAMED_COUNT, 'the shell cache holds exactly the ' + NAMED_COUNT + ' app scripts the document names: ' + JSON.stringify(afterB.scripts));

    over.set('/index.html', { type: 'text/html', body: htmlOf(bundleC) });
    over.set('/' + bundleC, { type: 'application/javascript', body: bodyA + '\nwindow.__vpBuildC = 1;\n' });
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await page.waitForTimeout(1200);
    const afterC = await cacheState(page);
    assert.equal(afterC.names, bundleC, 'a second update lands too: ' + JSON.stringify(afterC));
    assert.equal(afterC.scripts.length, NAMED_COUNT, 'and the cache still holds exactly ' + NAMED_COUNT + ' app scripts after two updates, not one more each time: ' + JSON.stringify(afterC.scripts));
    assert.deepEqual(errors, [], 'no page errors: ' + errors.join(' | '));
    console.log('2 good wifi: cached ' + JSON.stringify(afterC.scripts) + ' (' + NAMED_COUNT + ' scripts, two updates)');
  });

  // ---- 3. heal: a device already broken is repaired by one good load -------------------------------------------------
  await withOrigin(async ({ origin, ctx, kill, errors }) => {
    const page = await openApp(origin, ctx);
    // The broken state the old worker left behind: a cached document naming a bundle the device does not have, and no
    // bundle at all under that name.
    await page.evaluate(async (doc) => {
      const keys = await caches.keys();
      const shell = keys.filter((k) => k.indexOf('vp-shell-') === 0)[0];
      const c = await caches.open(shell);
      await c.put('/', new Response(doc, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
    }, htmlOf('app-1.deadbeef00.js'));
    const broken = await cacheState(page);
    assert.equal(broken.names, 'app-1.deadbeef00.js', 'the device is broken before the heal: ' + JSON.stringify(broken));
    assert.equal(broken.scripts.indexOf('/app-1.deadbeef00.js'), -1, 'and it does not hold the bundle its document names: ' + JSON.stringify(broken.scripts));

    // One good load. The navigation fetches the real document, caches the scripts it names first, and only then replaces
    // the document.
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await page.waitForTimeout(1200);
    const healed = await cacheState(page);
    assert.equal(healed.names, bundleA, 'one good load puts the real document back: ' + JSON.stringify(healed));
    assert.ok(healed.scripts.indexOf('/' + bundleA) >= 0, 'with the bundle it names: ' + JSON.stringify(healed.scripts));

    kill();
    await page.waitForTimeout(300);
    await page.waitForTimeout(400);
    await page.close().catch(() => {});
    errors.length = 0;
    const offline = await openOffline(origin, ctx);
    assert.equal(offline.booted, true, 'and the repaired copy opens with no connection: ' + JSON.stringify(offline));
    assert.deepEqual(errors, [], 'no page errors: ' + errors.join(' | '));
    console.log('3 heal     : broken -> ' + JSON.stringify(healed.scripts) + ' -> opened offline with ' + JSON.stringify(offline.scripts));
  });

  console.log('round 13169: the offline copy is the last whole build');
})().catch((e) => { console.error(String((e && e.message) || e).slice(0, 800)); process.exitCode = 1; });
