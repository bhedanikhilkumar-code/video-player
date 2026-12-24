// Run with: node tests/round9953-the-prepared-pictures-are-evicted-by-ordinary-browsing.browser.cjs
//
// Round 9953 (worker 14): the card says "Save list pictures before a trip", and the store it saves into is the same
// rolling window the worker keeps for whatever the library has shown lately - 400 keys, oldest dropped first (measured
// in 9952). So preparing pictures does not protect them: ordinary browsing after the preparation pushes the oldest
// ones out, and the card's own count cannot tell the person which of their prepared pictures are gone.
//
// This test is a WITNESS, not a guard for correct behaviour: it asserts what the app does today, so the day someone
// protects the prepared set this test goes red and must be inverted. The lane note says so in the same words.
//
// The three sentences in conflict, all the app's own:
//   card hint:    "Save list pictures before a trip. ... Up to 100 videos, two small pictures each. ..."
//   worker:       "keeps the newest 400 YouTube thumbnails the library has shown on this device and serves them when
//                  the network drops"
//   card review:  "Saved pictures: {n}" - a count of the whole store, which is 400 either way.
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
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; }
  const head = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr), pngChunk('IDAT', zlib.deflateSync(raw))]);
  const end = pngChunk('IEND', Buffer.alloc(0));
  const pad = Math.max(0, (padTo || 0) - head.length - end.length - 12);
  const padChunk = pad > 0 ? pngChunk('tEXt', Buffer.concat([Buffer.from('pad\0', 'ascii'), Buffer.alloc(pad, 0x78)])) : Buffer.alloc(0);
  return Buffer.concat([head, padChunk, end]);
}
const PIC = makePng(PIC_W, PIC_H, 10240);

const pad10 = (n) => String(n).padStart(10, '0');
const PREPARED = 50;    // per list: the app's own load path keeps the queue at 50, so two lists are needed
const BROWSED = 300;    // ordinary browsing afterwards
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
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9952b-'));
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
    const preparedIds = Array.from({ length: PREPARED }, (_, i) => 'q' + pad10(i))
      .concat(Array.from({ length: PREPARED }, (_, i) => 'f' + pad10(i)));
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

    // Before a trip: prepare the queue's pictures, exactly as the card does it.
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
    const afterPrep = await page.evaluate(async (urls) => {
      const cache = await caches.open('vp-thumbs-v1');
      const keys = await cache.keys();
      const have = new Set(keys.map(k => k.url));
      return { count: keys.length, present: urls.filter(u => have.has(u)).length };
    }, preparedUrls);
    assert.equal(afterPrep.present, preparedUrls.length, 'preparing must save every picture it reports: ' + JSON.stringify(afterPrep));

    // Then ordinary use: the library shows a few hundred other videos, and the worker caches each picture it shows.
    const browsedIds = Array.from({ length: BROWSED }, (_, i) => 'b' + pad10(i));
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
    }, browsedIds);
    assert.equal(browsed.ok, BROWSED, 'every browsed picture must load, or the test is not measuring what it says: ' + JSON.stringify(browsed));

    // What survived of what the person prepared.
    const after = await page.evaluate(async (urls) => {
      const cache = await caches.open('vp-thumbs-v1');
      const keys = await cache.keys();
      const have = new Set(keys.map(k => k.url));
      const present = urls.filter(u => have.has(u));
      const videos = new Set(present.map(u => u.split('/vi/')[1].split('/')[0]));
      return { count: keys.length, present: present.length, videos: videos.size };
    }, preparedUrls);

    // The card's own review button, which is the only way a person can check before a trip.
    await page.evaluate(() => document.getElementById('offlineReview342').click());
    await page.waitForFunction(() => /^Saved pictures: \d+$/.test(((document.getElementById('offlineMsg342') || {}).textContent || '').trim()), null, { timeout: 15000 });
    const reviewMessage = await page.evaluate(() => document.getElementById('offlineMsg342').textContent.trim());

    // The witness: today the store trims the prepared pictures away with the browsing, and both counts still read 400.
    const lost = preparedUrls.length - after.present;
    assert.equal(after.count, 400, 'the store must still hold its 400 keys after the browsing: ' + JSON.stringify(after));
    assert.ok(lost > 0, 'the prepared pictures must be evicted by ordinary browsing, which is what this witness records: ' + JSON.stringify({ prepared: preparedUrls.length, after, lost }));
    assert.ok(/Saved pictures: 400/.test(reviewMessage), 'the review line must count the whole store, so it cannot name what was lost: ' + reviewMessage);
    assert.deepEqual(errors, []);

    console.log('PASS (witness) preparing ' + PREPARED + ' videos saved ' + preparedUrls.length + ' pictures, and ' + BROWSED + ' ordinary browses later ' + lost + ' of them are gone while the card still says 400: ' + JSON.stringify({
      preparedMessage, prepared: preparedUrls.length, browsed: browsed.ok, storeCount: after.count,
      preparedStillThere: after.present, preparedVideosStillThere: after.videos, lost, reviewMessage,
    }));
  } finally {
    await context.close();
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
