// Run with: node tests/round10100-the-browsing-cache-keeps-the-most-recently-viewed.browser.cjs
//
// Worker 14. The browsing picture store (vp-thumbs-v1) has a cap of 400 keys (THUMB_MAX, measured in round 9952) and
// nothing user-facing states it. What had never been measured is which 400 it keeps: trimThumbs deletes
// keys.slice(0, keys.length - THUMB_MAX), the front of Cache.keys(), and the app does not control that order.
//
// Measured here on the real worker path, in one run:
//   1. with 400 keys seeded, ten fresh pictures leave the store at 400 - the cap holds;
//   2. the keys the trim drops are the ten inserted FIRST, and the ten fresh ones survive;
//   3. a picture re-viewed through the worker moves to the end of that order and survives the next trim, so the store
//      keeps the 400 most recently VIEWED pictures - the fetch handler refreshes a readable hit in the background
//      (cache.put + trimThumbs), which is what makes "the newest 400 thumbnails" true in browse order, not only in
//      first-cached order.
//
// The worker's own comment ("keeps the newest 400 YouTube thumbnails") is the claim under test. Point the refresh at
// nothing - drop the cache.put in the hit path - and assertion 3 fails: the re-viewed front entry is the next one
// dropped. Raise THUMB_MAX to 500 and assertion 1 fails on the count.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const THUMBS = 'vp-thumbs-v1';
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const PIC = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010802000000907753de0000000c4944415408d763f8cfc0000003010100189dd4ee0000000049454e44ae426082', 'hex');
const picUrl = (id) => 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg';
const seededId = (n) => 'b' + String(n).padStart(10, '0');
const freshId = (p, n) => p + String(n).padStart(10, '0');

function serve(req, res) {
  const host = String(req.headers.host || '').split(':')[0];
  if (/^i\d*\.ytimg\.com$/.test(host) || host === 'img.youtube.com') {
    res.setHeader('content-type', 'image/png');
    res.setHeader('cache-control', 'no-store');
    res.setHeader('access-control-allow-origin', '*');
    return res.end(PIC);
  }
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const b = fs.readFileSync(file);
    res.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(); }
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-browsing-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost,DNS:i.ytimg.com'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const origin = 'https://localhost:' + port;
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome', headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost',
      '--host-resolver-rules=MAP i.ytimg.com:443 127.0.0.1:' + port],
  });
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  const page = await context.newPage();

  try {
    await context.addInitScript(() => {
      try {
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
      } catch (e) {}
    });
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.evaluate(() => navigator.serviceWorker.register('/sw.js'));
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });

    // A store already at its cap, seeded highest id first so the insertion order and the id order disagree.
    const seeded = await page.evaluate(async ({ cacheName, bytes }) => {
      const c = await caches.open(cacheName);
      const body = new Uint8Array(bytes);
      for (let i = 399; i >= 0; i--) {
        await c.put('https://i.ytimg.com/vi/b' + String(i).padStart(10, '0') + '/mqdefault.jpg', new Response(body, { headers: { 'content-type': 'image/png' } }));
      }
      const keys = await c.keys();
      return { count: keys.length, first: keys[0].url, last: keys[keys.length - 1].url };
    }, { cacheName: THUMBS, bytes: Array.from(PIC) });
    assert.equal(seeded.count, 400, 'the store must start at its cap: ' + JSON.stringify(seeded));

    // Ten fresh pictures through the worker, which is what browsing does.
    const afterTen = await page.evaluate(async ({ cacheName, fresh }) => {
      const load = (u) => new Promise((res) => { const im = new Image(); im.onload = () => res(true); im.onerror = () => res(false); im.src = u; });
      for (const id of fresh) assertLoad(await load('https://i.ytimg.com/vi/' + id + '/mqdefault.jpg'));
      function assertLoad(ok) { if (!ok) throw new Error('a fresh picture did not load'); }
      const keys = await (await caches.open(cacheName)).keys();
      const have = new Set(keys.map(k => k.url));
      return {
        count: keys.length,
        droppedFirstTen: [390, 391, 392, 393, 394, 395, 396, 397, 398, 399].every(i => !have.has('https://i.ytimg.com/vi/b' + String(i).padStart(10, '0') + '/mqdefault.jpg')),
        keptLastSeeded: have.has('https://i.ytimg.com/vi/b0000000000/mqdefault.jpg'),
        freshKept: fresh.every(id => have.has('https://i.ytimg.com/vi/' + id + '/mqdefault.jpg')),
      };
    }, { cacheName: THUMBS, fresh: Array.from({ length: 10 }, (_, i) => freshId('n', i)) });

    assert.equal(afterTen.count, 400, 'the store must stay at its cap: ' + JSON.stringify(afterTen));
    assert.equal(afterTen.droppedFirstTen, true, 'the trim must drop the keys inserted first: ' + JSON.stringify(afterTen));
    assert.equal(afterTen.freshKept, true, 'the pictures just browsed must survive: ' + JSON.stringify(afterTen));
    assert.equal(afterTen.keptLastSeeded, true, 'the key inserted last must survive: ' + JSON.stringify(afterTen));

    // Re-view the entry now at the front - the one next in line - then ten more fresh pictures.
    const afterReview = await page.evaluate(async ({ cacheName, fresh }) => {
      const load = (u) => new Promise((res) => { const im = new Image(); im.onload = () => res(true); im.onerror = () => res(false); im.src = u; });
      const before = await (await caches.open(cacheName)).keys();
      const target = before[0].url;
      if (!(await load(target))) throw new Error('the re-viewed picture did not load');
      for (const id of fresh) if (!(await load('https://i.ytimg.com/vi/' + id + '/mqdefault.jpg'))) throw new Error('a fresh picture did not load');
      const keys = await (await caches.open(cacheName)).keys();
      const at = keys.findIndex(k => k.url === target);
      return { count: keys.length, target, at, kept: at >= 0, freshKept: fresh.every(id => keys.some(k => k.url === 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg')) };
    }, { cacheName: THUMBS, fresh: Array.from({ length: 10 }, (_, i) => freshId('p', i)) });

    assert.equal(afterReview.count, 400, 'the store must stay at its cap after the re-view: ' + JSON.stringify(afterReview));
    assert.equal(afterReview.kept, true, 'a re-viewed picture must not be the next one dropped: ' + JSON.stringify(afterReview));
    assert.equal(afterReview.freshKept, true, 'the fresh pictures must survive: ' + JSON.stringify(afterReview));

    console.log('the browsing store keeps the 400 most recently viewed pictures: ' + JSON.stringify({ seeded, afterTen, afterReview }));
  } finally {
    await context.close(); await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String(e && e.message || e).slice(0, 400)); process.exitCode = 1; });
