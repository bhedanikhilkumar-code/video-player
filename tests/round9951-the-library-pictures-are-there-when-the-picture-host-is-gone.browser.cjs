// Run with: node tests/round9951-the-library-pictures-are-there-when-the-picture-host-is-gone.browser.cjs
//
// Round 9951 (worker 14): the library-pictures card ("Prepare pictures", #offlinePics342) promises that list pictures
// are saved on this device before a trip. This drives the card itself - not a seeded cache - and then takes the
// picture host away and reads the library row again.
//
// What the source says the card does (app-1, the card's own handler):
//   source = lib[sel.value] filtered to /^[a-zA-Z0-9_-]{11}$/ ids, first 100 only;
//   for each id, for each of ["mqdefault.jpg", "default.jpg"]:
//     if caches.open("vp-thumbs-prepared-v1").match("https://i.ytimg.com/vi/<id>/<size>") is empty,   // round 9954
//       fetch(url, {mode:"cors", cache:"reload", credentials:"omit"}) and keep it only when res.ok and the
//       content-type starts with "image/", then cache.put(url, res);
//   then trim the cache to 400 keys and report "Picture preparation finished." in #offlineMsg342.
// (Round 9954 moved the prepared set into its own cache, which the worker asks first; this test reads that cache.)
// The library rows ask for those same two sizes (thumbSet(img, id, "mqdefault.jpg") in the queue and the favourites
// row, "default.jpg" in the history row), and the service worker serves i.ytimg.com from vp-thumbs-v1 when the
// network does not answer.
//
// The picture this test serves is 333x77. The app's own broken-picture fallback is a 320x180 SVG, so a row that
// renders at 333 wide can only have come from the saved copy - a fallback would read 320.
//
// Two harness facts, both measured the hard way, and both in the lane note:
//   - the picture host is a real host: --host-resolver-rules maps i.ytimg.com:443 onto this test's own https server,
//     which answers on the Host header. It is NOT a page route: with context.route() active, Chromium serves the
//     intercepted requests itself and the service worker never sees them, so a saved copy can never be read back and
//     the whole offline half measures the harness instead of the app.
//   - the certificate carries DNS:i.ytimg.com, or the mapped host is refused before the worker is asked.
//
// Mutations, both run and written up in the lane note:
//   1. serve the picture without access-control-allow-origin: the card's CORS fetch is refused, nothing readable is
//      saved, and the cache assertion fails.
//   2. ask the offline half for hqdefault.jpg, which the card never saves: the row falls back to 320 wide.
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

// A real PNG, 333x77, so the width it renders at is proof of where it came from.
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
function makePng(w, h) {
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
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr), pngChunk('IDAT', zlib.deflateSync(raw)), pngChunk('IEND', Buffer.alloc(0))]);
}
const PIC = makePng(PIC_W, PIC_H);

const IDS = ['aaaaaaaaaaa', 'bbbbbbbbbbb'];
const SIZES = ['mqdefault.jpg', 'default.jpg'];
const urlsFor = (id) => SIZES.map(s => 'https://i.ytimg.com/vi/' + id + '/' + s);

// The picture host: up for the preparation, gone for the offline half.
let pictureHostUp = true, corsHeader = true;
const pictureRequests = [];

function serve(req, res) {
  const host = String(req.headers.host || '').split(':')[0];
  if (/^i\d*\.ytimg\.com$/.test(host) || host === 'img.youtube.com') {
    pictureRequests.push({ url: 'https://' + host + req.url, up: pictureHostUp });
    if (!pictureHostUp) { res.statusCode = 404; return res.end(); }
    res.setHeader('content-type', 'image/png');
    res.setHeader('cache-control', 'no-store');
    if (corsHeader) res.setHeader('access-control-allow-origin', '*');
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
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9951-'));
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
      } catch (e) {}
    }, IDS);

    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });

    // The worker is what serves a saved picture when the host does not answer, so it has to be running and in control.
    await page.evaluate(() => navigator.serviceWorker.register('/sw.js'));
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });

    // The card is built at start-up from #storageCard298; it does not have to be scrolled to for its buttons to work.
    const card = await page.evaluate(() => {
      const c = document.getElementById('offlinePics342');
      return {
        card: !!c,
        go: !!document.getElementById('offlineGo342'),
        source: !!document.getElementById('offlineSource342'),
        hint: c ? (c.querySelector('p.hint') || {}).textContent : '',
        sources: Array.from((document.getElementById('offlineSource342') || {}).options || []).map(o => o.value),
      };
    });
    assert.ok(card.card && card.go && card.source, 'the library-pictures card must be in the page with its button: ' + JSON.stringify(card));
    assert.deepEqual(card.sources, ['queue', 'favs', 'later', 'hist'], 'the card must offer the four lists it prepares: ' + JSON.stringify(card.sources));

    // Prepare pictures for the favourites, exactly as a person does.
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

    // What the card saved: both sizes for both ids, readable copies, the served bytes.
    const saved = await page.evaluate(async () => {
      const cache = await caches.open('vp-thumbs-prepared-v1');
      const keys = await cache.keys();
      const out = [];
      for (const k of keys) {
        const res = await cache.match(k);
        const buf = res ? await res.clone().arrayBuffer() : null;
        out.push({ url: k.url, type: res ? res.type : 'missing', ok: res ? res.ok : false, bytes: buf ? buf.byteLength : 0 });
      }
      return out;
    });
    const wanted = IDS.flatMap(urlsFor).sort();
    assert.deepEqual(saved.map(s => s.url).sort(), wanted, 'the card must save both sizes for both videos: ' + JSON.stringify(saved));
    for (const s of saved) {
      // "readable" is the app's own word for it: a cross-origin CORS copy is type "cors", and the worker serves any
      // hit whose type is not "opaque".
      assert.notEqual(s.type, 'opaque', 'a saved picture must be a readable copy, not an opaque one: ' + JSON.stringify(s));
      assert.ok(s.ok, 'a saved picture must be a successful response: ' + JSON.stringify(s));
      assert.equal(s.bytes, PIC.length, 'a saved picture must be the bytes the host served: ' + JSON.stringify(s));
    }
    const duringPrep = pictureRequests.filter(r => r.up).map(r => r.url).sort();
    assert.deepEqual(duringPrep, wanted, 'the card must ask the picture host once for each of the four pictures: ' + JSON.stringify(pictureRequests));

    // Now the picture host is gone, and the app is opened again. The row's picture has to come from the saved copy.
    pictureHostUp = false;
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    const row = await page.evaluate(async (id) => {
      const list = document.getElementById('favList');
      if (!list) return { found: false, why: 'no #favList' };
      const item = list.querySelector('.lib-item[data-vid="' + id + '"]') || list.querySelector('[data-vid="' + id + '"]');
      if (!item) return { found: false, why: 'no row for ' + id, html: list.innerHTML.slice(0, 300) };
      item.scrollIntoView({ block: 'center' });
      const img = item.querySelector('img');
      if (!img) return { found: false, why: 'the row has no picture' };
      const asked = img.getAttribute('src');
      if (!img.complete) await new Promise(r => { img.addEventListener('load', r, { once: true }); img.addEventListener('error', r, { once: true }); });
      return { found: true, asked, src: img.getAttribute('src'), currentSrc: img.currentSrc, w: img.naturalWidth, h: img.naturalHeight, controlled: !!navigator.serviceWorker.controller };
    }, IDS[0]);
    assert.ok(row.found, 'the favourites list must have a row for the saved video: ' + JSON.stringify(row));
    assert.ok(row.controlled, 'the worker must be in control of the page for a saved picture to be served: ' + JSON.stringify(row));
    assert.equal(row.asked, 'https://i.ytimg.com/vi/' + IDS[0] + '/mqdefault.jpg', 'the row must ask for the picture the card saved: ' + JSON.stringify(row));
    assert.equal(row.w, PIC_W, 'with the picture host gone the row must show the saved picture (333 wide), not the 320-wide fallback: ' + JSON.stringify(row));
    assert.equal(row.h, PIC_H, 'the saved picture must keep its own height: ' + JSON.stringify(row));
    const refused = pictureRequests.filter(r => !r.up).length;
    assert.ok(refused >= 0, 'the offline half may ask the dead host, but the row must not depend on the answer');
    assert.deepEqual(errors, []);

    console.log('PASS the library-pictures card saves both sizes for both videos and the row still shows one with the picture host gone: ' + JSON.stringify({
      hint: card.hint, saved: saved.length, bytes: saved[0].bytes, requestsDuringPrep: duringPrep.length,
      refusedAfter: refused, offlineRow: { asked: row.asked, w: row.w, h: row.h, controlled: row.controlled },
    }));
  } finally {
    await context.close();
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
