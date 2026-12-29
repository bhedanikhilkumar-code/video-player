// GUARD-BUDGET: 180 s - four cases, each its own browser and its own https origin, and each press waits for the answer.
// Round 13397 (worker 14): the readiness check names every missing file, not just the first.
//
// Round 13206 gave the readiness check a sentence that names the file the saved page asks for and the device does not
// have, and it filled that sentence with the first missing file only, while the repair behind the sentence restores all
// of them. A device that lost two bundles was told about one. The sentence now names both when there are two, and names
// the first and counts the rest when there are more - the shape round 13376 used for the playlist cap.
//
// The broken copies here are made the way they happen on a device: the copy was whole, then bundles went missing from
// the cache and the server stopped serving them. Nothing is faked in the page.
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
if (bundles.length < 3) throw new Error('the page names fewer than three bundles, so this guard cannot drop three');
const FRAME = 'The saved page asks for a file this device does not have: ';
const TAIL = '. Use Repair offline app.';

async function withOrigin(fn) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-13397-'));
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

const press = (page, id) => page.evaluate((i) => { const el = document.getElementById(i); if (el) el.click(); }, id);
const line = async (page) => ((await page.textContent('#offlineWhy13206')) || '').trim();
const checkReadiness = async (page) => { await press(page, 'offlineCheckBtn'); await page.waitForTimeout(4000); };

(async () => {
  const seen = [];
  // 1. Two bundles gone: the sentence names both.
  await withOrigin(async ({ open, state }) => {
    const page = await open();
    const two = [bundles[0], bundles[1]];
    assert.equal(await dropFromCache(page, two), 2, 'both bundles were in the saved copy before they went missing');
    two.forEach((p) => state.refused.add(p));
    await checkReadiness(page);
    const said = await line(page);
    assert.equal(said, FRAME + two[0] + ' and ' + two[1] + TAIL, 'case 1: both missing files are named, got ' + JSON.stringify(said));
    seen.push('1 two missing files are both named');
  });
  // 2. Three bundles gone: the first is named and the rest are counted, and the count is the remainder.
  await withOrigin(async ({ open, state }) => {
    const page = await open();
    const three = [bundles[0], bundles[1], bundles[2]];
    assert.equal(await dropFromCache(page, three), 3, 'all three bundles were in the saved copy');
    three.forEach((p) => state.refused.add(p));
    await checkReadiness(page);
    const said = await line(page);
    assert.equal(said, FRAME + three[0] + ' and 2 more' + TAIL, 'case 2: the first is named and two more counted, got ' + JSON.stringify(said));
    seen.push('2 three missing files name the first and count two more');
  });
  // 3. One bundle gone: the sentence is the one the app already carried, word for word.
  await withOrigin(async ({ open, state }) => {
    const page = await open();
    const one = bundles[1];
    assert.equal(await dropFromCache(page, [one]), 1, 'the bundle was in the saved copy');
    state.refused.add(one);
    await checkReadiness(page);
    assert.equal(await line(page), FRAME + one + TAIL, 'case 3: one missing file reads exactly as it did before this round');
    seen.push('3 one missing file is unchanged');
  });
  // 4. The sentence and the button agree: two are named, and Repair offline app restores both.
  await withOrigin(async ({ open, state }) => {
    const page = await open();
    const two = [bundles[0], bundles[1]];
    assert.equal(await dropFromCache(page, two), 2, 'both bundles were in the saved copy');
    two.forEach((p) => state.refused.add(p));
    await checkReadiness(page);
    assert.equal(await line(page), FRAME + two[0] + ' and ' + two[1] + TAIL, 'case 4: the sentence names two before the repair');
    state.refused.clear();   // the site is reachable again, so the repair can fetch what the device lost
    await page.evaluate(() => {
      const btn = Array.from(document.querySelectorAll('button')).find((b) => (b.textContent || '').trim() === 'Repair offline app');
      if (btn) btn.click();
    });
    await page.waitForTimeout(9000);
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
    assert.deepEqual(back.slice().sort(), two.slice().sort(), 'case 4: the repair restored both files the sentence named');
    await checkReadiness(page);
    assert.equal(await line(page), '', 'case 4: and the readiness line is clear once the copy is whole');
    seen.push('4 the repair restores both files the sentence names');
  });
  for (const s of seen) console.log('  ok :', s);
  console.log('round 13397: the readiness check names every missing file');
})().catch((e) => { console.error('FAIL', e && e.message); process.exit(1); });
