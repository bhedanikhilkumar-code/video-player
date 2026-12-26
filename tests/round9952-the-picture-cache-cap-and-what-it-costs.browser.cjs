// Run with: node tests/round9952-the-picture-cache-cap-and-what-it-costs.browser.cjs
//
// Round 9952 (worker 14): the library-pictures store has two trims - the card's and the worker's - and both say 400.
// This measures the cap they actually hold, and what a full store costs the other stores on the same origin.
//
// From source (app-1, the card's handler; sw.js):
//   card:  writes to vp-thumbs-prepared-v1 (round 9954 split the prepared set out of the browsing cache) and trims it
//          by its record of ids in vp-pics-prepared.v1, deleting both sizes of the oldest id once the record passes 200;
//   worker: THUMBS = "vp-thumbs-v1", THUMB_MAX = 400, trimThumbs deletes keys.slice(0, keys.length - THUMB_MAX)
//   Both delete from the FRONT of Cache.keys(), which is insertion order, so both drop the OLDEST pictures.
//   Restore points are localStorage["vp-restorepoints.v1"]; the library is localStorage["vp-library.v1"]; the
//   pictures are Cache Storage. In Chrome those are different limits, which is the whole question.
//
// The picture served here is ~10 KB, padded so it is the size a real mqdefault.jpg is (the app's own comment says
// ~10 KB), because 400 keys of a 311-byte picture would prove the cap and say nothing about the cost.
//
// Mutations, both run and written up in the lane note:
//   1. raise the card's own trim from 400 to 500 and the cap assertion fails at 402 keys.
//   2. delete the worker's trimThumbs call and the worker-cap assertion fails above 400.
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

const PIC_W = 320, PIC_H = 180;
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
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const o = y * (w * 3 + 1) + 1 + x * 3;
      raw[o] = 40; raw[o + 1] = 160; raw[o + 2] = 200;
    }
  }
  const head = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr), pngChunk('IDAT', zlib.deflateSync(raw))]);
  const end = pngChunk('IEND', Buffer.alloc(0));
  const pad = Math.max(0, (padTo || 0) - head.length - end.length - 12);
  const padChunk = pad > 0 ? pngChunk('tEXt', Buffer.concat([Buffer.from('pad\0', 'ascii'), Buffer.alloc(pad, 0x78)])) : Buffer.alloc(0);
  return Buffer.concat([head, padChunk, end]);
}
const PIC = makePng(PIC_W, PIC_H, 10240);

const pad10 = (n) => String(n).padStart(10, '0');
const PRE = 398;                       // pre-filled keys, so the card's four take it past the cap
const preId = (i) => 'p' + pad10(i);   // 11 characters, the shape the card accepts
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
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9952-'));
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
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));

  try {
    await context.addInitScript((ids) => {
      try {
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
        localStorage.setItem('vp-library.v1', JSON.stringify({
          queue: [], hist: [],
          favs: ids.map((id, i) => ({ id, title: 'Saved video ' + (i + 1) })),
          later: [],
        }));
        // A restore point, written the way the app writes one: a value under its own key.
        localStorage.setItem('vp-restorepoints.v1', JSON.stringify([{ t: 1766000000000, label: 'before the trip', data: { favs: ids.map(id => ({ id })) } }]));
      } catch (e) {}
    }, ['fav00000001', 'fav00000002']);

    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.evaluate(() => navigator.serviceWorker.register('/sw.js'));
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });

    const estimate = () => page.evaluate(async () => {
      if (!navigator.storage || !navigator.storage.estimate) return null;
      const e = await navigator.storage.estimate();
      return { usage: e.usage, quota: e.quota, details: e.usageDetails || null };
    });

    const before = await estimate();

    // Fill the store to 398 keys the way the card fills it: the same picture, put under the addresses the rows ask for.
    // Round 9954 split the prepared pictures into their own cache (vp-thumbs-prepared-v1), which the worker asks
    // first; the card writes there and trims by its record of ids, not by a key count. So the store to fill is the
    // prepared one, both sizes per id, with the record the card trims by.
    const filled = await page.evaluate(async ({ n, sizes, picBytes }) => {
      const cache = await caches.open('vp-thumbs-prepared-v1');
      const body = new Uint8Array(picBytes);
      let put = 0;
      const ids = [];
      for (let i = 0; i < n / sizes.length; i++) {
        const id = 'p' + String(i).padStart(10, '0');
        ids.push(id);
        for (const size of sizes) {
          const url = 'https://i.ytimg.com/vi/' + id + '/' + size;
          await cache.put(url, new Response(body, { headers: { 'content-type': 'image/png' } }));
          put++;
        }
      }
      localStorage.setItem('vp-pics-prepared.v1', JSON.stringify(ids));
      return { put, keys: (await cache.keys()).length };
    }, { n: PRE, sizes: SIZES, picBytes: Array.from(PIC) });
    assert.equal(filled.put, PRE, 'the store must have taken every pre-filled picture: ' + JSON.stringify(filled));
    assert.equal(filled.keys, PRE, 'the store must hold exactly the pre-filled pictures before the card runs: ' + JSON.stringify(filled));

    // Now the card, for two videos: four pictures, and the trim that follows them.
    await page.evaluate(() => {
      const sel = document.getElementById('offlineSource342');
      sel.value = 'favs';
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      document.getElementById('offlineGo342').click();
    });
    await page.waitForFunction(() => {
      const m = document.getElementById('offlineMsg342');
      return m && /Picture preparation finished\./.test(m.textContent);
    }, null, { timeout: 90000 });

    const afterCard = await page.evaluate(async () => {
      const cache = await caches.open('vp-thumbs-prepared-v1');
      const keys = await cache.keys();
      return { count: keys.length, first: keys.slice(0, 3).map(k => k.url), last: keys.slice(-4).map(k => k.url) };
    });
    assert.equal(afterCard.count, 400, 'the card must leave the store at its cap of 400 keys, not above it: ' + JSON.stringify(afterCard));
    const newest = ['fav00000001', 'fav00000002'].flatMap(id => SIZES.map(s => picUrl(id, s)));
    for (const u of newest) {
      assert.ok(afterCard.last.indexOf(u) >= 0, 'the pictures the card just saved must be the newest, so they survive the trim: ' + u + ' in ' + JSON.stringify(afterCard.last));
    }
    assert.equal(afterCard.first[0], picUrl(preId(1), SIZES[0]), 'the trim must drop the OLDEST pictures, so the first key is the second id put: ' + JSON.stringify(afterCard.first));

    // The browsing cache the worker trims is a different store now, so fill it here: 398 pictures the library
    // happened to show, then three fresh ones through the worker take it past its own cap.
    const browsing = await page.evaluate(async ({ n, sizes, picBytes }) => {
      const cache = await caches.open('vp-thumbs-v1');
      const body = new Uint8Array(picBytes);
      for (let i = 0; i < n; i++) {
        const id = 'b' + String(i).padStart(10, '0');
        await cache.put('https://i.ytimg.com/vi/' + id + '/' + sizes[i % sizes.length], new Response(body, { headers: { 'content-type': 'image/png' } }));
      }
      return (await cache.keys()).length;
    }, { n: PRE, sizes: SIZES, picBytes: Array.from(PIC) });
    assert.equal(browsing, PRE, 'the browsing store must hold the pre-filled pictures before the worker runs: ' + browsing);

    // And the worker's own trim, on the path a library row takes: three fresh pictures through the worker.
    const worker = await page.evaluate(async ({ ids, sizes, picUrlFn }) => {
      const load = (url) => new Promise((resolve) => {
        const im = new Image();
        im.onload = () => resolve(true);
        im.onerror = () => resolve(false);
        im.src = url;
      });
      const out = [];
      for (const id of ids) out.push(await load('https://i.ytimg.com/vi/' + id + '/' + sizes[0]));
      const cache = await caches.open('vp-thumbs-v1');
      const keys = await cache.keys();
      return { loaded: out, count: keys.length, first: keys.slice(0, 4).map(k => k.url) };
    }, { ids: ['w0000000001', 'w0000000002', 'w0000000003'], sizes: SIZES });
    assert.deepEqual(worker.loaded, [true, true, true], 'each picture the worker is asked for must arrive: ' + JSON.stringify(worker));
    assert.equal(worker.count, 400, 'the worker must also leave the store at 400 keys: ' + JSON.stringify(worker));
    assert.equal(worker.first[0], 'https://i.ytimg.com/vi/b' + pad10(1) + '/' + SIZES[1 % SIZES.length], 'the worker must drop the oldest picture too: ' + JSON.stringify(worker.first));

    const after = await estimate();

    // What a full store costs the other stores on the same origin.
    const others = await page.evaluate(() => {
      const rp = localStorage.getItem('vp-restorepoints.v1');
      const lib = localStorage.getItem('vp-library.v1');
      return { restorePoints: rp ? JSON.parse(rp).length : 0, restorePointsBytes: rp ? rp.length : 0, libraryBytes: lib ? lib.length : 0 };
    });
    assert.equal(others.restorePoints, 1, 'a full picture store must not touch the restore point: ' + JSON.stringify(others));

    // And the app's own library write, at the cap: try the row chips until one of them changes the store.
    const save = await page.evaluate(async () => {
      const before = localStorage.getItem('vp-library.v1');
      const chips = Array.from(document.querySelectorAll('#favList .lib-item .chip'));
      const tried = [];
      for (const chip of chips) {
        const label = String(chip.textContent || '').trim();
        tried.push(label);
        chip.click();
        await new Promise(r => setTimeout(r, 60));
        if (localStorage.getItem('vp-library.v1') !== before) {
          return { wrote: true, chip: label, tried, bytes: localStorage.getItem('vp-library.v1').length, before: before ? before.length : 0 };
        }
      }
      return { wrote: false, tried, before: before ? before.length : 0 };
    });

    assert.deepEqual(errors, []);
    console.log('PASS the picture store holds at 400 keys through both trims, oldest first, and here is what it costs: ' + JSON.stringify({
      pictureBytes: PIC.length, keys: afterCard.count, perPicture: PIC.length,
      storeBytesAtCap: PIC.length * 400, estimateBefore: before, estimateAfter: after,
      usageDelta: before && after ? after.usage - before.usage : null,
      quota: after ? after.quota : null, restorePoints: others.restorePoints, libraryBytes: others.libraryBytes, librarySave: save,
    }));
  } finally {
    await context.close();
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
