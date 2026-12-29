// Run with: node tests/round9954-the-prepared-pictures-outrank-the-browsing-cache.browser.cjs
//
// Round 9954 (worker 14): the card says "Save list pictures before a trip", and round 9953 measured that ordinary
// browsing took half of them away while the card still said 400. The fix: prepared pictures live in their own cache
// (vp-thumbs-prepared-v1), the worker asks that cache first and serves a hit as it is, the browsing trim only ever
// touches vp-thumbs-v1, and the card's Review names how many prepared videos are fully covered.
//
// Red before the fix, in the same shape 9953 measured: 100 of the 200 prepared pictures were gone after 300 browses.
// This test asks the opposite and fails on the old code at the first prepared-count assertion.
//
// Mutations, both run and written up in the lane note:
//   1. put the card's preparation back into vp-thumbs-v1 and the prepared count falls to 100 after the browsing.
//   2. drop the prepared-first lookup in the worker's fetch handler and the offline render below shows the 320-wide
//      fallback instead of the saved 333-wide picture.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };

const PIC_W = 333, PIC_H = 77;
function crc32(buf) {
  let c, table = [];
  for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; table[n] = c >>> 0; }
  let crc = 0xffffffff;
  for (const b of buf) crc = table[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function makePng(w, h, padTo) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; }
  const head = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr), pngChunk('IDAT', zlib.deflateSync(raw))]);
  const end = pngChunk('IEND', Buffer.alloc(0));
  const pad = Math.max(0, (padTo || 0) - head.length - end.length - 12);
  const padChunk = pad > 0 ? pngChunk('tEXt', Buffer.concat([Buffer.from('pad\0', 'ascii'), Buffer.alloc(pad, 0x78)])) : Buffer.alloc(0);
  return Buffer.concat([head, padChunk, end]);
}
const PIC = makePng(PIC_W, PIC_H, 10240);

const PREPARED_CACHE = 'vp-thumbs-prepared-v1';
const BROWSING_CACHE = 'vp-thumbs-v1';
const pad10 = (n) => String(n).padStart(10, '0');
const PER_LIST = 50;
const BROWSED = 300;
const SIZES = ['mqdefault.jpg', 'default.jpg'];
const picUrl = (id, size) => 'https://i.ytimg.com/vi/' + id + '/' + size;

let pictureHostUp = true;
const pictureRequests = [];

function serve(req, res) {
  const host = String(req.headers.host || '').split(':')[0];
  if (/^i\d*\.ytimg\.com$/.test(host) || host === 'img.youtube.com') {
    pictureRequests.push({ url: 'https://' + host + req.url, up: pictureHostUp });
    if (!pictureHostUp) { res.statusCode = 404; return res.end(); }
    res.setHeader('content-type', 'image/png');
    res.setHeader('cache-control', 'no-store');
    res.setHeader('access-control-allow-origin', '*');
    return res.end(PIC);
  }
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const body = fs.readFileSync(file);
    res.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(body);
  } catch (e) { res.statusCode = 404; res.end(); }
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9954-'));
  const key = path.join(tmp, 'key.pem'), cert = path.join(tmp, 'cert.pem');
  try {
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
      '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost,DNS:i.ytimg.com'], { stdio: 'ignore' });
  } catch (e) {
    throw new Error('this test needs openssl to make a throwaway certificate: ' + String(e.message).split('\n')[0]);
  }
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const origin = 'https://localhost:' + port;
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost',
      '--host-resolver-rules=MAP i.ytimg.com:443 127.0.0.1:' + port + ', MAP img.youtube.com:443 127.0.0.1:' + port],
  });
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  const page = await context.newPage();
  page.on('dialog', d => d.accept());
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));

  try {
    const preparedIds = Array.from({ length: PER_LIST }, (_, i) => 'q' + pad10(i))
      .concat(Array.from({ length: PER_LIST }, (_, i) => 'f' + pad10(i)));
    await context.addInitScript((ids) => {
      try {
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
        localStorage.setItem('vp-library.v1', JSON.stringify({
          queue: ids.slice(0, ids.length / 2).map((id, i) => ({ id, title: 'Queued video ' + (i + 1) })),
          hist: [],
          favs: ids.slice(ids.length / 2).map((id, i) => ({ id, title: 'Saved video ' + (i + 1) })),
          later: [],
        }));
      } catch (e) {}
    }, preparedIds);

    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.evaluate(() => navigator.serviceWorker.register('/sw.js'));
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });

    const prepare = async (source) => {
      await page.evaluate((src) => {
        const sel = document.getElementById('offlineSource342');
        sel.value = src;
        sel.dispatchEvent(new Event('change', { bubbles: true }));
        document.getElementById('offlineGo342').click();
      }, source);
      await page.waitForFunction(() => {
        const m = document.getElementById('offlineMsg342');
        return m && /Picture preparation finished\./.test(m.textContent);
      }, null, { timeout: 90000 });
      return page.evaluate(() => document.getElementById('offlineMsg342').textContent.trim());
    };
    const preparedMessage = [await prepare('queue'), await prepare('favs')];

    const preparedUrls = preparedIds.flatMap(id => SIZES.map(s => picUrl(id, s)));
    const counts = () => page.evaluate(async ({ prep, browse, urls }) => {
      const p = await caches.open(prep), b = await caches.open(browse);
      const pk = await p.keys(), bk = await b.keys();
      const have = new Set(pk.map(k => k.url));
      return { preparedKeys: pk.length, browsingKeys: bk.length, stillPrepared: urls.filter(u => have.has(u)).length };
    }, { prep: PREPARED_CACHE, browse: BROWSING_CACHE, urls: preparedUrls });

    const afterPrep = await counts();
    assert.equal(afterPrep.preparedKeys, preparedUrls.length, 'preparing must save every picture into the prepared cache: ' + JSON.stringify({ afterPrep, preparedMessage }));
    assert.equal(afterPrep.stillPrepared, preparedUrls.length, 'every prepared picture must be in the prepared cache: ' + JSON.stringify(afterPrep));

    // Ordinary use: the library shows a few hundred other videos, and the worker caches each picture it shows.
    const browsed = await page.evaluate(async (ids) => {
      const load = (url) => new Promise((resolve) => {
        const im = new Image();
        im.onload = () => resolve(true);
        im.onerror = () => resolve(false);
        im.src = url;
      });
      let ok = 0;
      for (const id of ids) if (await load('https://i.ytimg.com/vi/' + id + '/mqdefault.jpg')) ok++;
      return { asked: ids.length, ok };
    }, Array.from({ length: BROWSED }, (_, i) => 'b' + pad10(i)));
    assert.equal(browsed.ok, BROWSED, 'every browsed picture must load, or this test is not measuring what it says: ' + JSON.stringify(browsed));

    const after = await counts();
    assert.equal(after.stillPrepared, preparedUrls.length, 'ordinary browsing must not take a prepared picture: ' + JSON.stringify(after));
    assert.equal(after.preparedKeys, preparedUrls.length, 'the prepared cache must hold exactly what was prepared: ' + JSON.stringify(after));
    assert.ok(after.browsingKeys <= 400, 'the browsing cache must still hold its own cap of 400: ' + JSON.stringify(after));

    // And the prepared picture still renders with the picture host gone.
    pictureHostUp = false;
    const offline = await page.evaluate(async (url) => new Promise((resolve) => {
      const im = new Image();
      im.onload = () => resolve({ loaded: true, w: im.naturalWidth, h: im.naturalHeight });
      im.onerror = () => resolve({ loaded: false });
      im.src = url;
    }), picUrl(preparedIds[0], SIZES[0]));
    assert.equal(offline.loaded, true, 'a prepared picture must still load with the picture host gone: ' + JSON.stringify(offline));
    assert.equal(offline.w, PIC_W, 'it must be the saved picture (333 wide), not the 320-wide fallback: ' + JSON.stringify(offline));

    // Review names coverage, which is the number a person asks before a trip.
    const review = async (prev) => {
      await page.evaluate(() => document.getElementById('offlineReview342').click());
      // Wait for the line to CHANGE, not for a line that already matched before the click: the preparation message
      // carries a "Saved pictures" count too, so the first version of this wait read the message it replaced.
      await page.waitForFunction((p) => {
        const t = ((document.getElementById('offlineMsg342') || {}).textContent || '').trim();
        return /Saved pictures: \d+/.test(t) && t !== p;
      }, prev, { timeout: 15000 });
      return page.evaluate(() => document.getElementById('offlineMsg342').textContent.trim());
    };
    const reviewed = await review(preparedMessage[1]);
    assert.ok(/Saved pictures: 200/.test(reviewed), 'review must count the prepared pictures: ' + reviewed);
    assert.ok(/Prepared videos: 100\/100/.test(reviewed), 'review must name how many prepared videos are fully covered: ' + reviewed);

    // Take one video's two pictures away and the coverage line must say so.
    await page.evaluate(async ({ prep, id, sizes }) => {
      const c = await caches.open(prep);
      for (const s of sizes) await c.delete('https://i.ytimg.com/vi/' + id + '/' + s);
    }, { prep: PREPARED_CACHE, id: preparedIds[0], sizes: SIZES });
    const reviewedAgain = await review(reviewed);
    assert.ok(/Prepared videos: 99\/100/.test(reviewedAgain), 'review must say which prepared videos lost their pictures: ' + reviewedAgain);

    // Clear takes the prepared pictures with the rest.
    await page.evaluate(() => document.getElementById('offlineClear342').click());
    await page.waitForFunction(() => /Pictures cleared\./.test(((document.getElementById('offlineMsg342') || {}).textContent || '').trim()), null, { timeout: 15000 });
    const cleared = await page.evaluate(async ({ prep, browse }) => {
      const names = await caches.keys();
      return { names, prep: !!(await caches.has(prep)), browse: !!(await caches.has(browse)) };
    }, { prep: PREPARED_CACHE, browse: BROWSING_CACHE });
    assert.equal(cleared.prep, false, 'Clear must remove the prepared pictures too: ' + JSON.stringify(cleared));
    assert.deepEqual(errors, []);

    console.log('PASS prepared pictures outrank the browsing cache: ' + JSON.stringify({
      preparedMessage, afterPrep, after, browsed: browsed.ok, offline, reviewed, reviewedAgain, cleared,
    }));
  } finally {
    await context.close();
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
