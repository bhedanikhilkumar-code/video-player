// Run with: node tests/round-pending-saving-the-same-file-twice-costs-nothing.browser.cjs
//
// Worker 14, round 12478. A person who picks the same file twice must not pay for it twice. The shelf dedupes on
// [name, size, lastModified] and its own words have a slot for it: "Saved: {saved}. Already saved: {same}. Not saved:
// {failed}." Nobody has measured that the second save really costs nothing - one row, one stored copy, the same bytes on
// the device - rather than a second copy of a large file under the same name.
//
// Measured on a real https origin with a real worker: the same webm is saved twice through the app's own shelf input, and
// the shelf's words, its rows and its IndexedDB stores are read after each save.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();  // round 14657: the /tmp fixture this guard names, written if missing

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css', '.webm': 'video/webm' };
const CLIP = fs.readFileSync('/tmp/clip.webm');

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

// The shelf as the browser holds it.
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

    await page.setInputFiles('#offlineFiles432', '/tmp/clip.webm');
    await page.waitForFunction(() => document.querySelectorAll('.offline-open432').length === 1, null, { timeout: 60000, polling: 200 });
    const first = {
      status: await page.evaluate(() => (document.getElementById('offlineStatus432') || {}).textContent),
      count: await page.evaluate(() => (document.getElementById('offlineCount432') || {}).textContent),
      stores: await page.evaluate(shelfStores),
    };

    // The same file again.
    await page.setInputFiles('#offlineFiles432', '/tmp/clip.webm');
    await page.waitForFunction(() => /Already saved/.test((document.getElementById('offlineStatus432') || {}).textContent || ''), null, { timeout: 30000, polling: 200 });
    await page.waitForTimeout(500);
    const second = {
      status: await page.evaluate(() => (document.getElementById('offlineStatus432') || {}).textContent),
      count: await page.evaluate(() => (document.getElementById('offlineCount432') || {}).textContent),
      rows: await page.evaluate(() => document.querySelectorAll('.offline-open432').length),
      stores: await page.evaluate(shelfStores),
    };

    assert.equal(second.rows, 1, 'the same file must not add a second row: ' + JSON.stringify(second));
    assert.equal(second.stores.meta, first.stores.meta, 'the same file must not add a second meta row: ' + JSON.stringify({ first: first.stores, second: second.stores }));
    assert.equal(second.stores.files, first.stores.files, 'the same file must not add a second stored copy: ' + JSON.stringify({ first: first.stores, second: second.stores }));
    assert.equal(second.stores.bytes, first.stores.bytes, 'the device must not hold the bytes twice: ' + JSON.stringify({ first: first.stores, second: second.stores }));
    assert.equal(second.count, first.count, 'the shelf size line must not grow: ' + JSON.stringify({ first: first.count, second: second.count }));
    assert.equal(second.status, 'Saved: 0. Already saved: 1. Not saved: 0.', 'the app must say what happened in its own words: ' + JSON.stringify(second.status));
    console.log('saving the same file twice costs nothing: ' + JSON.stringify({ first, second }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
