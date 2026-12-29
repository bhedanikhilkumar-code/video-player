// Run with: node tests/round11502-the-browsing-trim-never-takes-a-prepared-picture.browser.cjs
//
// Worker 14, round 11502. Round 9954 gave the pictures a person prepares for a trip their own cache, and sw.js says why
// in as many words: "Nothing on the browsing path may ever trim it - that is the whole promise the card makes before a
// trip." The two trims are separate functions over separate caches, which is what makes the promise hold, and nothing
// has ever driven them against each other.
//
// Measured here on a real https origin with a real worker and the picture host mapped onto the test's own server (the
// harness round 9951 established): both caches are filled past the four-hundred cap, one browsing picture is fetched
// through the worker so its trim runs, and the prepared cache must be untouched while the browsing one comes down to
// four hundred.
//
// The guard, shown able to fail, by name, and measured: point the browsing trim at the prepared cache (both trimThumbs
// calls take the prepared cache) and the run fails with the browsing cache left at 403 - the trim that should have taken
// it ran somewhere else - and the prepared cache at 400, two pictures it was promised gone.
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
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = 40; raw[o + 1] = 160; raw[o + 2] = 200; }
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr), pngChunk('IDAT', zlib.deflateSync(raw)), pngChunk('IEND', Buffer.alloc(0))]);
}
const PIC = makePng(64, 36);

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
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-11502-'));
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
      '--host-resolver-rules=MAP i.ytimg.com 127.0.0.1:' + port],
  });
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    } catch (e) {}
  });
  const page = await ctx.newPage();
  try {
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller !== null, null, { timeout: 60000 });

    // Both caches past the cap: 402 prepared pictures and 402 browsing pictures, all of them real cache entries.
    const seeded = await page.evaluate(async (pngB64) => {
      const bytes = Uint8Array.from(atob(pngB64), (c) => c.charCodeAt(0));
      const prep = await caches.open('vp-thumbs-prepared-v1');
      const browse = await caches.open('vp-thumbs-v1');
      const ids = [];
      for (let i = 0; i < 201; i++) {
        const id = String(i).padStart(11, 'a');
        ids.push(id);
        for (const size of ['mqdefault.jpg', 'default.jpg']) {
          await prep.put('https://i.ytimg.com/vi/' + id + '/' + size, new Response(bytes, { headers: { 'content-type': 'image/png' } }));
        }
      }
      for (let i = 0; i < 402; i++) {
        const id = String(i).padStart(11, 'b');
        await browse.put('https://i.ytimg.com/vi/' + id + '/mqdefault.jpg', new Response(bytes, { headers: { 'content-type': 'image/png' } }));
      }
      localStorage.setItem('vp-pics-prepared.v1', JSON.stringify(ids));
      return { prepared: (await prep.keys()).length, browsing: (await browse.keys()).length };
    }, PIC.toString('base64'));
    assert.deepEqual(seeded, { prepared: 402, browsing: 402 }, 'the two caches must start past the cap: ' + JSON.stringify(seeded));

    // One browsing picture through the worker: that is the path whose trim runs.
    const fetched = await page.evaluate(async () => {
      const r = await fetch('https://i.ytimg.com/vi/zzzzzzzzzzz/mqdefault.jpg', { mode: 'cors', credentials: 'omit' });
      return r.ok;
    });
    assert.equal(fetched, true, 'the browsing picture must come back readable');
    await page.waitForTimeout(1500);

    const after = await page.evaluate(async () => {
      const prep = await caches.open('vp-thumbs-prepared-v1');
      const browse = await caches.open('vp-thumbs-v1');
      return { prepared: (await prep.keys()).length, browsing: (await browse.keys()).length };
    });
    assert.equal(after.browsing, 400, 'the browsing trim must bring its own cache down to the cap: ' + JSON.stringify(after));
    assert.equal(after.prepared, 402, 'the browsing trim must never take a prepared picture: ' + JSON.stringify(after));
    console.log('the browsing trim never takes a prepared picture: ' + JSON.stringify({ seeded, after }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
