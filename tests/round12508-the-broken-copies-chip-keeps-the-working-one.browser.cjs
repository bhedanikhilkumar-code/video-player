// Run with: node tests/round-pending-the-broken-copies-chip-keeps-the-working-one.browser.cjs
//
// Worker 14, round 12508. The shelf has one chip that clears the rows whose bytes are already gone ("Remove the broken
// copies", with a count). 11221 measured it on a shelf where every copy was broken. The case a person actually meets is
// mixed: one broken row beside one that works, and the chip must take exactly the broken one - a chip labelled "the broken
// copies" that also removes a copy that plays is the worst kind of tidy-up.
//
// Measured on a real https origin with a real worker: two different files are saved, one copy's stored blob is removed the
// way a browser clean-up leaves it, the page is reloaded, the chip is pressed with the person's confirmation, and the rows,
// the store and the count line are read again.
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
const ONE = fs.readFileSync('/tmp/clip.webm');
const TWO = fs.readFileSync('/tmp/clip2.webm');

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const name = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  if (name === '/clip.webm') { res.setHeader('content-type', 'video/webm'); res.setHeader('cache-control', 'no-store'); return res.end(ONE); }
  if (name === '/clip2.webm') { res.setHeader('content-type', 'video/webm'); res.setHeader('cache-control', 'no-store'); return res.end(TWO); }
  try {
    const b = fs.readFileSync(path.join(root, name));
    res.setHeader('content-type', TYPES[path.extname(name)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(); }
}

function dropBytesOf(name) {
  return new Promise((resolve) => {
    const r = indexedDB.open('vp-offline-media432.v1', 1);
    r.onerror = () => resolve({ error: 'open' });
    r.onsuccess = () => {
      const d = r.result;
      const tx = d.transaction(['meta', 'files'], 'readwrite');
      const meta = tx.objectStore('meta').getAll();
      const files = tx.objectStore('files');
      let dropped = 0;
      meta.onsuccess = () => { for (const m of meta.result || []) { if (m.name === name) { files.delete(m.id); dropped++; } } };
      tx.oncomplete = () => { resolve({ dropped }); d.close(); };
      tx.onerror = tx.onabort = () => { resolve({ error: 'tx' }); d.close(); };
    };
  });
}

function shelfStores() {
  return new Promise((resolve) => {
    const r = indexedDB.open('vp-offline-media432.v1', 1);
    r.onerror = () => resolve({ error: 'open' });
    r.onsuccess = () => {
      const d = r.result;
      const tx = d.transaction(['meta', 'files'], 'readonly');
      const meta = tx.objectStore('meta').getAll();
      const all = tx.objectStore('files').getAll();
      tx.oncomplete = () => {
        const blobs = all.result || [];
        resolve({ names: (meta.result || []).map((m) => m.name), meta: (meta.result || []).length, files: blobs.length, bytes: blobs.reduce((n, b) => n + (b && b.size ? b.size : 0), 0) });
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

    await page.setInputFiles('#offlineFiles432', ['/tmp/clip.webm', '/tmp/clip2.webm']);
    await page.waitForFunction(() => document.querySelectorAll('.offline-open432').length === 2, null, { timeout: 60000, polling: 200 });

    // One copy's bytes go missing underneath its row.
    const dropped = await page.evaluate(dropBytesOf, 'clip.webm');
    assert.equal(dropped.dropped, 1, 'the measurement must remove one copy\'s bytes: ' + JSON.stringify(dropped));
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.evaluate(() => { const d = document.getElementById('offlineShelf432'); if (d) d.open = true; });
    await page.waitForFunction(() => {
      const b = document.getElementById('offlineClearBroken10511');
      return b && !b.hidden;
    }, null, { timeout: 30000, polling: 200 });
    const before = {
      chip: await page.evaluate(() => document.getElementById('offlineClearBroken10511').textContent),
      count: await page.evaluate(() => (document.getElementById('offlineCount432') || {}).textContent),
      stores: await page.evaluate(shelfStores),
    };

    // The chip, with the person's confirmation standing in for the dialog 10504 measured.
    await page.evaluate(() => { window.vpConfirm = () => Promise.resolve(true); });
    await page.evaluate(() => document.getElementById('offlineClearBroken10511').click());
    await page.waitForFunction(() => document.querySelectorAll('.offline-open432').length !== 2, null, { timeout: 30000, polling: 200 });
    await page.waitForTimeout(800);
    const after = {
      count: await page.evaluate(() => (document.getElementById('offlineCount432') || {}).textContent),
      status: await page.evaluate(() => (document.getElementById('offlineStatus432') || {}).textContent),
      chipHidden: await page.evaluate(() => { const b = document.getElementById('offlineClearBroken10511'); return b ? b.hidden : null; }),
      stores: await page.evaluate(shelfStores),
    };

    assert.deepEqual(after.stores.names, ['clip2.webm'], 'the chip must remove exactly the broken copy: ' + JSON.stringify(after.stores));
    assert.equal(after.stores.files, 1, 'the working copy\'s bytes must stay: ' + JSON.stringify(after.stores));
    assert.equal(after.stores.bytes, TWO.length, 'the working copy must keep its own bytes: ' + JSON.stringify({ expected: TWO.length, got: after.stores }));
    assert.ok(new RegExp('^Offline files: 1 · ').test(after.count || ''), 'the count line must still count the working copy: ' + JSON.stringify(after.count));
    assert.equal(after.chipHidden, true, 'with no broken copy left the chip must go: ' + JSON.stringify(after));
    console.log('the broken-copies chip keeps the working one: ' + JSON.stringify({ before, after }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
