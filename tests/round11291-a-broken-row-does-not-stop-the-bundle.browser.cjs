// Run with: node tests/round11291-a-broken-row-does-not-stop-the-bundle.browser.cjs
//
// Worker 14, round 11291. Round 11243 settled what a row without its bytes is: "a row with a health line, not a copy, so
// it neither fills the shelf nor claims room in it", and the count line was changed to count only usable copies. The
// bundle export was not: it takes `all()` - every row, broken ones included - checks the 20-file and 250 MB limits
// against that, and then throws away the whole export if any single row's bytes are missing.
//
// So one broken row on the shelf stops the bundle, and the sentence blames the copies: "The bundle could not be created.
// Check that every shelf copy exists and has its original size, then try again." The copies that exist are fine. The
// shelf's own count line says so - and a shelf at its documented 20 usable copies with one broken row beside them is
// refused for being over 20 files.
//
// Measured here with real saves through the card's input, and a real eviction: one row's bytes are deleted from the
// store the way the browser evicts them (round 11243's own test does this). The bundle must carry the copies the shelf
// counts.
//
// The guards, shown able to fail, by name, both measured: drop the usable-only filter and both assertions fail with the
// "could not be created" sentence; filter the rows the bundle carries but keep the limit check on every row and the
// twenty-copy assertion fails, because 21 rows is more than 20 even when only 20 of them are copies.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const b = fs.readFileSync(file);
    res.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(); }
}

const shelf = (page) => page.evaluate(() => {
  const rows = Array.from(document.querySelectorAll('#offlineRows432 article.offline-row432')).map((a) => ({
    name: a.querySelector('strong') ? a.querySelector('strong').textContent.trim() : null,
    size: a.querySelector('p.hint') ? a.querySelector('p.hint').textContent.trim() : null,
  }));
  const c = document.getElementById('offlineCount432');
  const b = document.getElementById('offlineBundleStatus437');
  return { rows, count: c ? c.textContent.trim() : null, bundle: b ? b.textContent.trim() : null };
});

// The browser's own eviction: the row's metadata stays, its bytes are gone.
const evict = (page, name) => page.evaluate(async (n) => {
  const db = await new Promise((res, rej) => { const q = indexedDB.open('vp-offline-media432.v1', 1); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  const metas = await new Promise((res, rej) => { const tx = db.transaction('meta', 'readonly'); const r = tx.objectStore('meta').getAll(); r.onsuccess = () => res(r.result || []); r.onerror = () => rej(r.error); });
  const gone = metas.filter((m) => m.name === n).map((m) => m.id);
  if (!gone.length) throw new Error('no row named ' + n);
  await new Promise((res, rej) => { const tx = db.transaction('files', 'readwrite'); gone.forEach((id) => tx.objectStore('files').delete(id)); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); });
  db.close();
  return gone.length;
}, name);

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-11291-'));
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
  page.on('download', () => {});
  const files = [];
  for (let i = 1; i <= 21; i++) {
    const p = path.join(tmp, 'clip' + i + '.mp4');
    fs.writeFileSync(p, Buffer.alloc(4096 + i * 16, i));
    files.push(p);
  }
  // The line goes to "Preparing offline file bundle..." first, so the answer is the first line that is neither the
  // line it had before the press nor that one.
  const waitBundle = async (from) => {
    await page.waitForFunction((prev) => {
      const b = document.getElementById('offlineBundleStatus437');
      if (!b) return false;
      const t = b.textContent.trim();
      return t !== prev && t !== 'Preparing offline file bundle...';
    }, from, { timeout: 60000, polling: 100 });
    return (await shelf(page)).bundle;
  };
  try {
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.evaluate(() => { document.getElementById('offlineShelf432').open = true; document.getElementById('offlineBundle437').open = true; });
    await page.waitForTimeout(500);

    // A: two good copies and one evicted row. The shelf counts two; the bundle must carry two.
    await page.setInputFiles('#offlineFiles432', files.slice(0, 3));
    await page.waitForFunction(() => document.querySelectorAll('#offlineRows432 article.offline-row432').length === 3, null, { timeout: 30000, polling: 100 });
    assert.equal(await evict(page, 'clip2.mp4'), 1, 'the eviction must remove exactly one row\'s bytes');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.evaluate(() => { document.getElementById('offlineShelf432').open = true; document.getElementById('offlineBundle437').open = true; });
    await page.waitForTimeout(800);
    const a0 = await shelf(page);
    assert.equal(a0.rows.length, 3, 'three rows are still on the shelf, one of them broken: ' + JSON.stringify(a0));
    assert.match(a0.count, /Offline files: 2 /, 'the shelf counts the two usable copies: ' + JSON.stringify(a0));
    const before = a0.bundle;
    await page.click('#offlineBundleExport437');
    const a1 = await waitBundle(before);
    assert.match(a1, /Bundle download requested: 2 files/, 'a broken row must not stop the bundle of the copies that exist: ' + JSON.stringify({ a1 }));

    // B: the shelf at its documented 20 copies, with the broken row still beside them. 21 rows, 20 copies.
    await page.setInputFiles('#offlineFiles432', files.slice(3, 21));
    await page.waitForFunction(() => document.querySelectorAll('#offlineRows432 article.offline-row432').length === 21, null, { timeout: 60000, polling: 100 });
    const b0 = await shelf(page);
    assert.match(b0.count, /Offline files: 20 /, 'twenty usable copies are on the shelf: ' + JSON.stringify(b0));
    const beforeB = b0.bundle;
    await page.click('#offlineBundleExport437');
    const b1 = await waitBundle(beforeB);
    assert.match(b1, /Bundle download requested: 20 files/, 'a shelf at its own 20-copy limit must still bundle its copies: ' + JSON.stringify({ b1 }));
    console.log('a broken row does not stop the bundle: ' + JSON.stringify({ broken: a1, full: b1 }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
