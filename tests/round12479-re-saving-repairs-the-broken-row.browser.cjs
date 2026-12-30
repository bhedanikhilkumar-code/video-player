// GUARD-BUDGET: 60 s - measured 17 s alone on this box (2026-12-25); it launches a browser and drives a real save, a real removal and a real re-save.
// Run with: node tests/round-pending-re-saving-repairs-the-broken-row.browser.cjs
//
// Worker 14, round 12479. When a copy's bytes go missing underneath it - a browser that clears one origin's storage, a
// profile tidy-up - the row says "Saved copy is missing or incomplete. Re-save the original file to repair it." That is an
// instruction, and nobody has measured that following it works: the same row repaired, the bytes back, the health line
// gone, the count line counting it again, and the copy opening once more. 11243 measured the broken state and the numbers
// that stop counting it; this measures the repair the row asks for.
//
// Measured on a real https origin with a real worker: a copy is saved, its stored blob is removed the way the browser
// would (the meta row stays, the bytes go), the shelf is read, then the same file is saved again and everything is read
// once more.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css', '.webm': 'video/webm' };
// Round 14043 (downloader): the clip this guard needs is made here, not borrowed from the box. It used to be
// fs.readFileSync('/tmp/clip.webm') - a file nothing in the tree creates - so on any machine without somebody's leftover
// fixture it died with ENOENT before it opened a browser, and its red said nothing about the repair it is named for. One
// second of black at 64x64 is a valid webm, it costs a kilobyte, and it is deleted with the rest of the temp directory.
const clipDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-clip-'));
const CLIP_PATH = path.join(clipDir, 'clip.webm');
execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=black:s=64x64:d=1',
  '-c:v', 'libvpx', '-b:v', '50k', '-y', CLIP_PATH], { stdio: 'ignore' });
const CLIP = fs.readFileSync(CLIP_PATH);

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

// The shelf as the browser holds it, plus a way to take the bytes away the way the browser does: the meta row stays.
function shelfStores(dropBytes) {
  return new Promise((resolve) => {
    const r = indexedDB.open('vp-offline-media432.v1', 1);
    r.onerror = () => resolve({ error: 'open' });
    r.onsuccess = () => {
      const d = r.result;
      const tx = d.transaction(['meta', 'files'], dropBytes ? 'readwrite' : 'readonly');
      const meta = tx.objectStore('meta').getAll();
      const files = tx.objectStore('files');
      let dropped = 0;
      if (dropBytes) {
        const keys = files.getAllKeys();
        keys.onsuccess = () => { for (const k of keys.result || []) { files.delete(k); dropped++; } };
      }
      const all = files.getAll();
      tx.oncomplete = () => {
        const blobs = all.result || [];
        resolve({ dropped, meta: (meta.result || []).length, files: blobs.length, bytes: blobs.reduce((n, b) => n + (b && b.size ? b.size : 0), 0) });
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

    await page.setInputFiles('#offlineFiles432', CLIP_PATH);
    await page.waitForFunction(() => document.querySelectorAll('.offline-open432').length === 1, null, { timeout: 60000, polling: 200 });
    const saved = { count: await page.evaluate(() => (document.getElementById('offlineCount432') || {}).textContent), stores: await page.evaluate(shelfStores, false) };

    // The bytes go missing underneath the row, the way a browser cleaning storage leaves them.
    const dropped = await page.evaluate(shelfStores, true);
    assert.ok(dropped.dropped >= 1, 'the measurement must remove the stored bytes: ' + JSON.stringify(dropped));
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.evaluate(() => { const d = document.getElementById('offlineShelf432'); if (d) d.open = true; });
    await page.waitForFunction(() => document.querySelectorAll('.offline-open432').length === 1, null, { timeout: 30000, polling: 200 });
    const broken = {
      count: await page.evaluate(() => (document.getElementById('offlineCount432') || {}).textContent),
      health: await page.evaluate(() => { const h = document.querySelector('.offline-health437'); if (!h) return null; const r = h.getBoundingClientRect(); return { hidden: h.hidden, w: Math.round(r.width), h: Math.round(r.height) }; }),
      openDisabled: await page.evaluate(() => { const b = document.querySelector('.offline-open432'); return b ? b.disabled : null; }),
    };
    assert.ok(broken.health && broken.health.hidden === false, 'the row must say its bytes are gone: ' + JSON.stringify(broken));

    // The instruction the row gives: re-save the original file.
    await page.setInputFiles('#offlineFiles432', CLIP_PATH);
    await page.waitForFunction(() => /Saved: 1/.test((document.getElementById('offlineStatus432') || {}).textContent || ''), null, { timeout: 30000, polling: 200 });
    await page.waitForTimeout(800);
    const repaired = {
      status: await page.evaluate(() => (document.getElementById('offlineStatus432') || {}).textContent),
      count: await page.evaluate(() => (document.getElementById('offlineCount432') || {}).textContent),
      rows: await page.evaluate(() => document.querySelectorAll('.offline-open432').length),
      health: await page.evaluate(() => { const h = document.querySelector('.offline-health437'); if (!h) return null; const r = h.getBoundingClientRect(); return { hidden: h.hidden, w: Math.round(r.width), h: Math.round(r.height) }; }),
      stores: await page.evaluate(shelfStores, false),
    };
    assert.equal(repaired.rows, 1, 'the repair must not add a second row: ' + JSON.stringify(repaired));
    assert.ok(repaired.health && repaired.health.hidden === true && repaired.health.h === 0, 'the health line must go once the bytes are back: ' + JSON.stringify(repaired.health));
    assert.equal(repaired.stores.bytes, saved.stores.bytes, 'the repaired copy must hold the bytes again: ' + JSON.stringify({ saved: saved.stores, repaired: repaired.stores }));
    assert.equal(repaired.count, saved.count, 'the count line must count the repaired copy again: ' + JSON.stringify({ saved: saved.count, repaired: repaired.count }));

    // And it opens again.
    await page.evaluate(() => document.querySelector('.offline-open432').click());
    await page.waitForFunction(() => {
      const v = document.getElementById('lpVideo');
      return v && !v.hidden && v.readyState >= 2 && !!v.currentSrc;
    }, null, { timeout: 30000, polling: 100 });
    console.log('re-saving repairs the broken row: ' + JSON.stringify({ saved, broken, repaired }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.rmSync(clipDir, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
