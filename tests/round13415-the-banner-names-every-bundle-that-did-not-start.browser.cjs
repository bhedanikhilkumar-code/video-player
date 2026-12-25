// GUARD-BUDGET: 200 s - four cases, each its own browser and its own https origin, and three of them reload into a
// broken copy. Measured while writing it: about 25-30 s a case.
// Round 13415 (worker 14): the startup banner names every bundle that did not start, not just the first.
//
// Round 9222 made the banner collect exactly which app-* bundles never set their flag, and 13303 made it name one of them
// in a sentence of its own. It named missingSrc13303[0] - always the first - while the repair chip beside it restores all
// of them, so a device that lost two bundles got a sentence about one. That is the half-truth round 13397 took out of the
// readiness line one surface over, on the surface a person sees when the app cannot start at all.
//
// The broken copy here is made the way it happens on a device: the copy was whole, then bundles went missing from the
// cache and the server stopped serving them. Nothing is faked in the page.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const bundles = (indexHtml.match(/app-\d+\.[0-9a-f]{6,}\.js/g) || []).filter((v, i, a) => a.indexOf(v) === i).map((n) => '/' + n);
if (bundles.length < 3) throw new Error('the page names fewer than three bundles, so this guard cannot break three');
const FRAME = 'The saved page asks for a file this device does not have: ';

async function withOrigin(fn) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-13415-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const state = { refused: new Set() };
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const p = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
    if (state.refused.has(p)) { res.statusCode = 404; res.end(); return; }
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
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, serviceWorkers: 'allow' });
  const open = async () => {
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      try {
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
      } catch (e) {}
    });
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.waitForTimeout(1200);
    return page;
  };
  try {
    await fn({ origin, ctx, open, state });
  } finally {
    await ctx.close().catch(() => {});
    await browser.close().catch(() => {});
    server.close();
  }
}

const dropFromCache = (page, paths) => page.evaluate(async (targets) => {
  const keys = await caches.keys();
  let gone = 0;
  for (const k of keys) {
    if (k.indexOf('vp-shell-') !== 0) continue;
    const c = await caches.open(k);
    for (const t of targets) if (await c.delete(t)) gone++;
  }
  return gone;
}, paths);

const bannerLine = async (page) => {
  await page.waitForSelector('#vpBootWarn325', { timeout: 20000 });
  const el = await page.$('#vpBootMissing13303');
  return el ? ((await el.textContent()) || '').trim() : null;
};
const breakCopy = async (page, state, paths) => {
  assert.equal(await dropFromCache(page, paths), paths.length, 'every bundle named was in the saved copy before it went missing');
  paths.forEach((p) => state.refused.add(p));
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
};

(async () => {
  const seen = [];
  // 1. Two bundles did not start: the banner names both.
  await withOrigin(async ({ open, state }) => {
    const page = await open();
    const two = bundles.slice(-2);
    await breakCopy(page, state, two);
    const said = await bannerLine(page);
    assert.equal(said, FRAME + two[0] + ' and ' + two[1] + '.', 'case 1: both bundles that did not start are named, got ' + JSON.stringify(said));
    seen.push('1 two bundles that did not start are both named');
  });
  // 2. Three did not start: the first is named and the rest counted, and the count is the remainder.
  await withOrigin(async ({ open, state }) => {
    const page = await open();
    const three = bundles.slice(-3);
    await breakCopy(page, state, three);
    const said = await bannerLine(page);
    assert.equal(said, FRAME + three[0] + ' and 2 more.', 'case 2: the first is named and two more counted, got ' + JSON.stringify(said));
    seen.push('2 three name the first and count two more');
  });
  // 3. One did not start: the sentence is the one the banner already carried, word for word.
  await withOrigin(async ({ open, state }) => {
    const page = await open();
    const one = bundles[bundles.length - 1];
    await breakCopy(page, state, [one]);
    assert.equal(await bannerLine(page), FRAME + one + '.', 'case 3: one bundle reads exactly as it did before this round');
    seen.push('3 one bundle is unchanged');
  });
  // 4. The sentence and the button agree: two are named, and Repair offline app brings both back.
  await withOrigin(async ({ open, state }) => {
    const page = await open();
    const two = bundles.slice(-2);
    await breakCopy(page, state, two);
    assert.equal(await bannerLine(page), FRAME + two[0] + ' and ' + two[1] + '.', 'case 4: the sentence names two before the repair');
    // The repair lives in the state where the tab's own Reload has already been tried and the copy is still broken.
    // The repair lives in the state where the tab's own Reload has already been tried and the copy is still broken, so
    // the site keeps refusing through that reload - a reachable site repairs the page by itself, which is the 13303
    // lesson - and is healed only once the chip is on screen.
    await page.evaluate(() => { try { sessionStorage.setItem('vpBootReload325', '1'); } catch (e) {} });
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForSelector('#vpBootFix13303', { timeout: 20000 });
    state.refused.clear();   // the site is reachable again, so the repair can fetch what the device lost
    await page.evaluate(() => { const b = document.getElementById('vpBootFix13303'); if (b) b.click(); });
    await page.waitForFunction(() => !document.getElementById('vpBootWarn325'), null, { timeout: 30000 });
    const back = await page.evaluate(async (targets) => {
      const keys = await caches.keys();
      const have = [];
      for (const k of keys) {
        if (k.indexOf('vp-shell-') !== 0) continue;
        const c = await caches.open(k);
        for (const t of targets) if (await c.match(t)) have.push(t);
      }
      return have;
    }, two);
    assert.deepEqual(back.slice().sort(), two.slice().sort(), 'case 4: the repair restored both files the banner named');
    // The repair reloads into a whole copy, so the app's own flag arrives with that load rather than instantly.
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 20000 });
    seen.push('4 the repair restores both files the banner names');
  });
  for (const s of seen) console.log('  ok :', s);
  console.log('round 13415: the banner names every bundle that did not start');
})().catch((e) => { console.error('FAIL', e && e.message); process.exit(1); });
