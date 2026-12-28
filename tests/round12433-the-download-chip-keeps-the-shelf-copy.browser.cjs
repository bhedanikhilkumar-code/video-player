// Run with: node tests/round-pending-the-download-chip-keeps-the-shelf-copy.browser.cjs
//
// Worker 14, round 12433. A person who saved a copy can take it back out: the row's "Download saved device copy" chip
// says, in its own words, "Download requested. Check your browser downloads. The shelf copy was kept." Two things are
// promised there and neither has been measured: the file that arrives is the copy they saved, with its own name and its
// own bytes, and the shelf still holds it afterwards. A chip that hands over an empty file, or that quietly empties the
// shelf to make the download, breaks a promise the person is reading on screen.
//
// Measured on a real https origin with a real worker: the webm is saved through the app's own shelf input, the app's own
// download chip is pressed, the browser's download is captured and compared with the file that was saved, and the shelf
// is read again afterwards.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css', '.webm': 'video/webm' };
// Round 11942 (w2): this guard saves a copy and reads the name the download carries - it never plays the clip, so any
// bytes will do. It read /tmp/clip.webm, which nothing in this repository creates, and died with ENOENT on a clean tree.
const CLIP_FILE = (() => {
  try { fs.accessSync('/tmp/clip.webm'); return '/tmp/clip.webm'; } catch (e) {
    const made = Buffer.alloc(64 * 1024, 7);
    Buffer.from('1a45dfa3', 'hex').copy(made, 0);   // a webm/EBML header, so the type is right
    fs.mkdirSync('/tmp/clip-11942', { recursive: true });
    const p = '/tmp/clip-11942/clip.webm';
    fs.writeFileSync(p, made);
    return p;
  }
})();
const CLIP = fs.readFileSync(CLIP_FILE);

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const name = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  if (name === '/clip.webm') { res.setHeader('content-type', 'video/webm'); res.setHeader('cache-control', 'no-store'); return res.end(CLIP); }
  try {
    const b = fs.readFileSync(path.join(root, name));
    res.setHeader('content-type', TYPES[path.extname(name)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(); }
}

// The shelf as the browser holds it: the row on screen is not the copy, the stored blob is.
function shelfStores() {
  return new Promise((resolve) => {
    const r = indexedDB.open('vp-offline-media432.v1', 1);
    r.onerror = () => resolve({ error: 'open' });
    r.onsuccess = () => {
      const d = r.result;
      const tx = d.transaction(['meta', 'files'], 'readonly');
      const meta = tx.objectStore('meta').getAll();
      const files = tx.objectStore('files').getAll();
      tx.oncomplete = () => {
        const blobs = files.result || [];
        resolve({ meta: (meta.result || []).length, files: blobs.length, bytes: blobs.reduce((n, b) => n + (b && b.size ? b.size : 0), 0) });
        d.close();
      };
      tx.onerror = tx.onabort = () => { resolve({ error: 'tx' }); d.close(); };
    };
  });
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-pend-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = 'https://localhost:' + server.address().port;
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome', headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost'],
  });
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, acceptDownloads: true });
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
    await page.evaluate(() => { const d = document.getElementById('offlineShelf432'); if (d) d.open = true; });

    await page.setInputFiles('#offlineFiles432', CLIP_FILE);
    await page.waitForFunction(() => {
      const b = document.querySelector('.offline-open432');
      return b && !b.disabled;
    }, null, { timeout: 60000, polling: 200 });

    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 30000 }),
      page.evaluate(() => document.querySelector('.offline-export435').click()),
    ]);
    const saved = path.join(tmp, 'got.bin');
    await download.saveAs(saved);
    const got = fs.statSync(saved).size;
    const name = download.suggestedFilename();

    await page.waitForTimeout(800);
    const after = await page.evaluate(() => ({
      rows: document.querySelectorAll('.offline-open432').length,
      status: (document.getElementById('offlineStatus432') || {}).textContent,
      count: (document.getElementById('offlineCount432') || {}).textContent,
    }));
    after.stores = await page.evaluate(shelfStores);

    assert.equal(name, 'clip.webm', 'the download must carry the copy\'s own name: ' + JSON.stringify({ name }));
    assert.equal(got, CLIP.length, 'the download must be the copy that was saved, byte for byte: ' + JSON.stringify({ got, expected: CLIP.length }));
    assert.equal(after.rows, 1, 'the shelf copy must be kept: ' + JSON.stringify(after));
    assert.equal(after.stores.meta, 1, 'the stored copy must still be there after the download: ' + JSON.stringify(after.stores));
    assert.equal(after.stores.files, 1, 'the stored bytes must still be there after the download: ' + JSON.stringify(after.stores));
    assert.equal(after.stores.bytes, CLIP.length, 'the stored copy must be the same bytes: ' + JSON.stringify(after.stores));
    assert.equal(after.status, 'Download requested. Check your browser downloads. The shelf copy was kept.', 'the chip\'s own sentence must be what happened: ' + JSON.stringify(after));
    console.log('the download chip keeps the shelf copy: ' + JSON.stringify({ name, got, expected: CLIP.length, after }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
