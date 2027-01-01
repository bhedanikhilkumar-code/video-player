// Run with: node tests/round11243-a-shelf-of-broken-copies-says-so.browser.cjs
//
// Worker 14, round 11243. The shelf's count line and its "Up to 20 files, 100 MB each and 250 MB total" cap counted
// every stored entry, including copies whose bytes the browser had cleaned up. Measured before the fix: with all three
// copies' bytes gone, the rows each said "Saved copy is missing or incomplete. Re-save the original file to repair it."
// and pressing Open answered honestly, but the count line still read "Offline files: 3 · 6.0 KB of 250 MB" and a new
// file was refused - "Not saved: 1. Choose audio or video files within the shelf limits..." - for room that was not
// used. The rows told the truth and the numbers did not.
//
// A copy you cannot open is not a copy: the count and the cap now count only usable copies. Nothing is deleted - broken
// rows stay visible with their health line, so the person still knows what to re-save.
//
// The guards, shown able to fail, by name: count every row in the count line again and assertion C fails with
// "3 · 6.0 KB" for a shelf holding no bytes; count every row in the cap again and assertion D fails because the new file
// is refused.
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
  const rows = Array.from(document.querySelectorAll('#offlineRows432 article'));
  return {
    count: document.getElementById('offlineCount432').textContent.trim(),
    rows: rows.length,
    broken: rows.filter(r => { const h = r.querySelector('.offline-health437'); return h && !h.hidden; }).length,
    status: document.getElementById('offlineStatus432').textContent.trim(),
  };
});

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-10510-'));
  const clips = [];
  for (let i = 1; i <= 21; i++) {
    const p = path.join(tmp, 'c' + i + '.mp4');
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=32x32:rate=5', '-t', '0.4', '-pix_fmt', 'yuv420p', p], { stdio: 'ignore' });
    clips.push(p);
  }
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
    await page.evaluate(() => { document.getElementById('offlineShelf432').open = true; });

    await page.setInputFiles('#offlineFiles432', clips.slice(0, 3));
    await page.waitForFunction(() => /Saved: 3\./.test(document.getElementById('offlineStatus432').textContent), null, { timeout: 60000 });
    await page.waitForTimeout(900);
    const saved = await shelf(page);
    assert.equal(saved.rows, 3, 'three copies must be on the shelf: ' + JSON.stringify(saved));
    assert.equal(saved.count.includes('3'), true, 'a healthy shelf of three must count three: ' + JSON.stringify(saved.count));

    // The browser cleans up behind the person: every copy's bytes go, the entries stay.
    await page.evaluate(async () => {
      const db = await new Promise((res, rej) => { const q = indexedDB.open('vp-offline-media432.v1', 1); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
      const metas = await new Promise((res, rej) => { const tx = db.transaction('meta', 'readonly'), r = tx.objectStore('meta').getAll(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
      await new Promise((res, rej) => { const tx = db.transaction('files', 'readwrite'); metas.forEach(m => tx.objectStore('files').delete(m.id)); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); });
      db.close();
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.evaluate(() => { document.getElementById('offlineShelf432').open = true; });
    await page.waitForTimeout(1200);
    const broken = await shelf(page);
    // A: nothing was deleted behind the person's back - the rows are still there, each saying it is broken.
    assert.equal(broken.rows, 3, 'the broken rows must stay visible: ' + JSON.stringify(broken));
    assert.equal(broken.broken, 3, 'every broken row must say so: ' + JSON.stringify(broken));
    // C: the numbers tell the truth about a shelf that holds no bytes.
    assert.equal(broken.count.includes('Offline files: 0'), true, 'a shelf with no usable copy must count zero: ' + JSON.stringify(broken.count));
    assert.equal(broken.count.includes('6.0 KB'), false, 'a shelf holding no bytes must not claim 6 KB: ' + JSON.stringify(broken.count));
    assert.equal(/\b0(\.\d+)? KB/.test(broken.count), true, 'the size must read as zero: ' + JSON.stringify(broken.count));

    // D: and a save is not refused for room that is not used.
    await page.setInputFiles('#offlineFiles432', [clips[3]]);
    await page.waitForFunction(() => /Saved: \d+\./.test(document.getElementById('offlineStatus432').textContent) && !/Saving/.test(document.getElementById('offlineStatus432').textContent), null, { timeout: 60000 });
    await page.waitForTimeout(1200);
    const after = await shelf(page);
    assert.equal(after.status.startsWith('Saved: 1.'), true, 'a new copy must be saved even though broken rows remain: ' + JSON.stringify(after.status));
    assert.equal(after.count.includes('Offline files: 1'), true, 'the count must name the one usable copy: ' + JSON.stringify(after.count));
    assert.equal(after.rows, 4, 'the broken rows stay and the new one is added: ' + JSON.stringify(after));
    // E: a shelf at the cap whose copies are all broken must not refuse a save. Twenty broken entries used to fill
    // the shelf; only usable copies may fill it.
    const ctx2 = await browser.newContext({ ignoreHTTPSErrors: true });
    await ctx2.addInitScript(() => {
      try {
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
      } catch (e) {}
    });
    const full = await ctx2.newPage();
    await full.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await full.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await full.evaluate(() => { document.getElementById('offlineShelf432').open = true; });
    await full.setInputFiles('#offlineFiles432', clips.slice(0, 20));
    await full.waitForFunction(() => /Saved: 20\./.test(document.getElementById('offlineStatus432').textContent), null, { timeout: 60000 });
    await full.waitForTimeout(900);
    await full.evaluate(async () => {
      const db = await new Promise((res, rej) => { const q = indexedDB.open('vp-offline-media432.v1', 1); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
      const metas = await new Promise((res, rej) => { const tx = db.transaction('meta', 'readonly'), r = tx.objectStore('meta').getAll(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
      await new Promise((res, rej) => { const tx = db.transaction('files', 'readwrite'); metas.forEach(m => tx.objectStore('files').delete(m.id)); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); });
      db.close();
    });
    await full.reload({ waitUntil: 'domcontentloaded' });
    await full.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await full.evaluate(() => { document.getElementById('offlineShelf432').open = true; });
    await full.waitForTimeout(1200);
    const fullBroken = await shelf(full);
    assert.equal(fullBroken.count.includes('Offline files: 0'), true, 'twenty broken entries must count zero: ' + JSON.stringify(fullBroken.count));
    await full.setInputFiles('#offlineFiles432', [clips[20]]);
    await full.waitForFunction(() => /Saved: \d+\./.test(document.getElementById('offlineStatus432').textContent) && !/Saving/.test(document.getElementById('offlineStatus432').textContent), null, { timeout: 60000 });
    await full.waitForTimeout(1200);
    const fullAfter = await shelf(full);
    assert.equal(fullAfter.status.startsWith('Saved: 1.'), true, 'a shelf full of broken entries must still accept a usable copy: ' + JSON.stringify(fullAfter.status));
    assert.equal(fullAfter.count.includes('Offline files: 1'), true, 'the count must name the one usable copy: ' + JSON.stringify(fullAfter.count));
    await ctx2.close();
    console.log('a shelf of broken copies says so: ' + JSON.stringify({ saved: saved.count, broken: broken.count, after: after.count, status: after.status, fullBroken: fullBroken.count, fullAfter: fullAfter.count }));
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch(e => { console.error(String((e && e.message) || e).slice(0, 600)); process.exitCode = 1; });
