// Run with: node tests/round-pending-removing-a-saved-copy-frees-its-space.browser.cjs
//
// Worker 14, round 12412. "Remove offline copy" promises the copy is gone. 10504 measured that the removal asks first
// and that a cancel costs nothing; what nobody measured is the effect: after the person confirms, the row, the bytes it
// held and the space the shelf reports must all come back. A shelf that drops the row and keeps the blob is the worst
// version of this - the person is told the space is free and the device keeps filling up.
//
// Measured on a real https origin with a real worker: a copy is saved through the app's own shelf input, the shelf's own
// count line and the IndexedDB stores are read, the app's own remove chip is pressed with the person's confirmation, and
// then the row, the meta row, the stored bytes and the count line are read again.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css', '.webm': 'video/webm' };
// Round 11941 (w2): this guard saves a copy, removes it and reads the bytes and the space back - it never plays the
// clip, so any bytes will do. It read /tmp/clip.webm, which nothing in this repository creates, so on a clean machine it
// died with ENOENT before opening a browser: a guard that is red on a clean tree protects nothing.
const CLIP_FILE = (() => {
  try { fs.accessSync('/tmp/clip.webm'); return '/tmp/clip.webm'; } catch (e) {
    const made = Buffer.alloc(64 * 1024, 7);
    Buffer.from('1a45dfa3', 'hex').copy(made, 0);   // a webm/EBML header, so the type is right
    const p = '/tmp/clip-11941.webm';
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

// The shelf as the browser holds it: one meta row and one blob per copy.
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
    await page.evaluate(() => { const d = document.getElementById('offlineShelf432'); if (d) d.open = true; });

    await page.setInputFiles('#offlineFiles432', CLIP_FILE);
    await page.waitForFunction(() => {
      const b = document.querySelector('.offline-open432');
      return b && !b.disabled;
    }, null, { timeout: 60000, polling: 200 });
    const before = {
      count: await page.evaluate(() => (document.getElementById('offlineCount432') || {}).textContent),
      stores: await page.evaluate(shelfStores),
      rows: await page.evaluate(() => document.querySelectorAll('.offline-open432').length),
    };
    assert.equal(before.rows, 1, 'one copy must be on the shelf: ' + JSON.stringify(before));
    assert.equal(before.stores.meta, 1, 'the shelf must hold one meta row: ' + JSON.stringify(before.stores));
    assert.ok(before.stores.bytes > 0, 'the shelf must hold the copy bytes: ' + JSON.stringify(before.stores));

    // The app's own remove chip, with the person's confirmation standing in for the dialog 10504 measured.
    await page.evaluate(() => { window.vpConfirm = () => Promise.resolve(true); });
    await page.evaluate(() => document.querySelector('.offline-delete432').click());
    await page.waitForFunction(() => document.querySelectorAll('.offline-open432').length === 0, null, { timeout: 30000, polling: 200 });
    await page.waitForTimeout(500);
    const after = {
      count: await page.evaluate(() => (document.getElementById('offlineCount432') || {}).textContent),
      status: await page.evaluate(() => (document.getElementById('offlineStatus432') || {}).textContent),
      stores: await page.evaluate(shelfStores),
      rows: await page.evaluate(() => document.querySelectorAll('.offline-open432').length),
    };
    assert.equal(after.stores.meta, 0, 'the meta row must be gone: ' + JSON.stringify(after.stores));
    assert.equal(after.stores.files, 0, 'the stored bytes must be gone: ' + JSON.stringify(after.stores));
    assert.equal(after.stores.bytes, 0, 'the shelf must hold no bytes after the removal: ' + JSON.stringify(after.stores));
    assert.notEqual(after.count, before.count, 'the shelf count line must report the removal: ' + JSON.stringify({ before: before.count, after: after.count }));
    console.log('removing a saved copy frees its space: ' + JSON.stringify({ before, after }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
