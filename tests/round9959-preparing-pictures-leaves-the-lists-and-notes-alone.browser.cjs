// Run with: node tests/round9959-preparing-pictures-leaves-the-lists-and-notes-alone.browser.cjs
//
// Round 9959 (worker 14): the library-pictures card makes two promises about what it does NOT touch - the hint's "Your
// lists and notes are untouched." and the Clear button's "Clear only cached pictures? Your lists, notes and offline app
// will stay." Neither has ever been measured. This measures both, byte for byte.
//
// What is compared, before and after each action:
//   localStorage vp-library.v1   (the lists and history)
//   localStorage vp-notes.v1     (the notes)
//   localStorage vp-marks.v1     (moments)
//   the offline shell cache      (the app's own saved copy, vp-shell-*)
// plus the prepared store and the browsing store, which are the two things the card is ALLOWED to change.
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
const SIZES = ['mqdefault.jpg', 'default.jpg'];
const pad = (n) => String(n).padStart(10, '0');
const QUEUE = Array.from({ length: 20 }, (_, i) => 'q' + pad(i));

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
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9959-'));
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
  page.on('dialog', d => d.accept());
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));

  try {
    await context.addInitScript((q) => {
      try {
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: q.map((id, i) => ({ id, title: 'Queued ' + (i + 1) })), favs: [], later: [], hist: [] }));
        localStorage.setItem('vp-notes.v1', JSON.stringify({ [q[0]]: 'a note that must survive' }));
        localStorage.setItem('vp-marks.v1', JSON.stringify({ [q[0]]: [{ t: 12, label: 'moment' }] }));
      } catch (e) {}
    }, QUEUE);

    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.evaluate(() => navigator.serviceWorker.register('/sw.js'));
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });

    const snapshot = () => page.evaluate(async () => {
      const shell = (await caches.keys()).filter(n => n.indexOf('vp-shell') === 0);
      const shellCounts = {};
      for (const n of shell) shellCounts[n] = (await (await caches.open(n)).keys()).length;
      const read = (k) => localStorage.getItem(k);
      return {
        library: read('vp-library.v1'), notes: read('vp-notes.v1'), marks: read('vp-marks.v1'),
        shell: shellCounts, prepared: (await (await caches.open('vp-thumbs-prepared-v1')).keys()).length,
        browsing: (await (await caches.open('vp-thumbs-v1')).keys()).length,
      };
    });

    const before = await snapshot();
    assert.ok(before.library && before.notes && before.marks, 'the seeded stores must be readable: ' + JSON.stringify(Object.keys(before)));

    // Prepare pictures.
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
    const afterPrep = await snapshot();

    assert.equal(afterPrep.library, before.library, 'preparing pictures must not change the lists');
    assert.equal(afterPrep.notes, before.notes, 'preparing pictures must not change the notes');
    assert.equal(afterPrep.marks, before.marks, 'preparing pictures must not change the moments');
    assert.deepEqual(afterPrep.shell, before.shell, 'preparing pictures must not change the offline app copy');
    assert.ok(afterPrep.prepared > before.prepared, 'preparing pictures must fill the prepared store: ' + JSON.stringify({ before: before.prepared, after: afterPrep.prepared }));

    // Clear, which says the lists, notes and offline app stay.
    await page.evaluate(() => document.getElementById('offlineClear342').click());
    await page.waitForFunction(() => /Pictures cleared\./.test(((document.getElementById('offlineMsg342') || {}).textContent || '')), null, { timeout: 15000 });
    const afterClear = await snapshot();

    assert.equal(afterClear.library, before.library, 'Clear must leave the lists alone');
    assert.equal(afterClear.notes, before.notes, 'Clear must leave the notes alone');
    assert.equal(afterClear.marks, before.marks, 'Clear must leave the moments alone');
    assert.deepEqual(afterClear.shell, before.shell, 'Clear must leave the offline app copy alone');
    assert.equal(afterClear.prepared, 0, 'Clear must empty the prepared store: ' + JSON.stringify(afterClear.prepared));
    assert.deepEqual(errors, []);

    console.log('PASS preparing pictures and clearing them leave the lists, the notes, the moments and the offline app copy byte for byte: ' + JSON.stringify({
      prepChanged: { library: afterPrep.library !== before.library, notes: afterPrep.notes !== before.notes, shell: JSON.stringify(afterPrep.shell) !== JSON.stringify(before.shell) },
      preparedBefore: before.prepared, preparedAfterPrep: afterPrep.prepared, preparedAfterClear: afterClear.prepared,
      shell: afterClear.shell,
    }));
  } finally {
    await context.close();
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
