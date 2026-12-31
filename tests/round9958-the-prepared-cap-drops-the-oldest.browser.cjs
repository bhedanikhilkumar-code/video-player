// Run with: node tests/round9958-the-prepared-cap-drops-the-oldest.browser.cjs
//
// Round 9958 (worker 14): the prepared cap must drop the OLDEST prepared pictures, which is what its sentence says
// ("Only the first 200 videos are kept. The earlier pictures were cleared."). 9955 measured the opposite: the trim took
// the pictures of the run that tipped the store over, because it deleted the front of Cache.keys() and that order is
// not the order the person prepared in.
//
// The fix this test drives: the card keeps the preparation order in vp-pics-prepared.v1, newest last, so the trim drops
// ids from the FRONT of that record and deletes their pictures by URL - the record's order, not the store's.
//
// Red on the old code: with 200 prepared ids already in the record and the store at its cap, one more run must take the
// first 50 ids' pictures. The old trim takes whatever sits at the front of Cache.keys() instead.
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
const PREPARED = 'vp-thumbs-prepared-v1';
const RECORD = 'vp-pics-prepared.v1';
const SIZES = ['mqdefault.jpg', 'default.jpg'];
const picUrl = (id, s) => 'https://i.ytimg.com/vi/' + id + '/' + s;
const pad = (n) => String(n).padStart(10, '0');

function crc32(buf) {
  let c, table = [];
  for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; table[n] = c >>> 0; }
  let crc = 0xffffffff;
  for (const b of buf) crc = table[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function makePng(w, h) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const PIC = makePng(320, 180);

const QUEUE = Array.from({ length: 50 }, (_, i) => 'q' + pad(i));
const OLD_IDS = Array.from({ length: 200 }, (_, i) => 'p' + pad(i));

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
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9958-'));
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
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));

  try {
    await context.addInitScript((q) => {
      try {
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: q.map((id, i) => ({ id, title: 'Queued ' + (i + 1) })), favs: [], later: [], hist: [] }));
      } catch (e) {}
    }, QUEUE);

    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.evaluate(() => navigator.serviceWorker.register('/sw.js'));
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });

    // A store already at its cap, with the record holding the same 200 ids in the order they were prepared.
    const seeded = await page.evaluate(async ({ cacheName, record, ids, sizes, bytes }) => {
      const c = await caches.open(cacheName);
      const body = new Uint8Array(bytes);
      for (const id of ids.slice().reverse()) for (const s of sizes) {
        await c.put('https://i.ytimg.com/vi/' + id + '/' + s, new Response(body, { headers: { 'content-type': 'image/png' } }));
      }
      localStorage.setItem(record, JSON.stringify(ids));
      return { keys: (await c.keys()).length, record: JSON.parse(localStorage.getItem(record)).length };
    }, { cacheName: PREPARED, record: RECORD, ids: OLD_IDS, sizes: SIZES, bytes: Array.from(PIC) });
    assert.equal(seeded.keys, 400, 'the store must start at its cap: ' + JSON.stringify(seeded));

    // One more run of the card, which tips it over and must drop the OLDEST 50 videos.
    await page.evaluate(() => {
      const sel = document.getElementById('offlineSource342');
      sel.value = 'queue';
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      document.getElementById('offlineGo342').click();
    });
    await page.waitForFunction(() => {
      const m = document.getElementById('offlineMsg342');
      return m && /Picture preparation finished\./.test(m.textContent);
    }, null, { timeout: 90000 });
    const message = await page.evaluate(() => document.getElementById('offlineMsg342').textContent.trim());

    const after = await page.evaluate(async ({ cacheName, record, oldIds, queue, sizes }) => {
      const c = await caches.open(cacheName);
      const have = new Set((await c.keys()).map(k => k.url));
      const has = (id, s) => have.has('https://i.ytimg.com/vi/' + id + '/' + s);
      return {
        keys: have.size,
        record: JSON.parse(localStorage.getItem(record) || '[]').length,
        oldest50Gone: oldIds.slice(0, 50).every(id => sizes.every(s => !has(id, s))),
        newest50Kept: oldIds.slice(-50).every(id => sizes.every(s => has(id, s))),
        runKept: queue.every(id => sizes.every(s => has(id, s))),
        firstRecordId: JSON.parse(localStorage.getItem(record) || '[]')[0],
      };
    }, { cacheName: PREPARED, record: RECORD, oldIds: OLD_IDS, queue: QUEUE, sizes: SIZES });

    assert.equal(after.keys, 400, 'the store must stay at its cap: ' + JSON.stringify(after));
    assert.equal(after.oldest50Gone, true, 'the cap must drop the OLDEST prepared videos: ' + JSON.stringify(after));
    assert.equal(after.newest50Kept, true, 'the newest prepared videos must survive: ' + JSON.stringify(after));
    assert.equal(after.runKept, true, 'the run that tipped the store over must keep its own pictures: ' + JSON.stringify(after));
    assert.equal(after.record, 200, 'the record must stay at 200 ids: ' + JSON.stringify(after));
    assert.equal(after.firstRecordId, OLD_IDS[50], 'the record must lose its first 50 ids, oldest first: ' + JSON.stringify(after));
    assert.ok(/Only the first 200 videos are kept\. The earlier pictures were cleared\./.test(message), 'the run that hits the cap must say so: ' + message);
    assert.deepEqual(errors, []);

    console.log('PASS the prepared cap drops the oldest 50 videos and keeps the run that tipped it: ' + JSON.stringify({ seeded, after, message }));
  } finally {
    await context.close();
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
