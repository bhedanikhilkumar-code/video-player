// Run: node tests/round15057-the-shelf-repair-path-holds.browser.cjs
// Round 15057 (w19): the shelf card tells the truth about a broken copy, and re-saving the same file repairs it. Three
// shapes, measured: a healthy copy carries no health line and is counted; with its blob dropped from the store the row
// stays, the health line shows where it can be seen, and the count drops to 0 with no bytes; re-saving the same file
// clears the line and brings the count and the bytes back.
// for as long as it stayed open, while localStorage-backed cards (language, queue, playlists, favourites) synced in
// 3-125 ms. A save or a remove now pings the other tabs over a BroadcastChannel and a tab with the card open repaints.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
function body(p) {
  p = p.replace(/\/{2,}/g, '/');
  if (p === '/' || p === '/index.html') return { type: 'text/html', data: fs.readFileSync(root + '/index.html') };
  try { const f = path.join(root, p); return { type: TYPES[path.extname(f)] || 'application/octet-stream', data: fs.readFileSync(f) }; } catch (e) { return null; }
}
function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const b = body(decodeURIComponent(url.pathname));
  if (!b) { res.statusCode = 404; return res.end(); }
  res.setHeader('content-type', b.type); res.setHeader('cache-control', 'no-cache'); res.end(b.data);
}
async function openCard(page) {
  return page.evaluate(async () => {
    const d = Array.from(document.querySelectorAll('details')).find((x) => /Offline file shelf/i.test(x.textContent || ''));
    if (!d) return false;
    if (!d.open) d.querySelector('summary').click();
    await new Promise((r) => setTimeout(r, 500));
    return d.open;
  });
}
async function shelfRows(page) {
  return page.evaluate(() => Array.from(document.querySelectorAll('#offlineRows432 article strong')).map((s) => s.textContent));
}
(async () => {
  const clip = path.join(os.tmpdir(), 'shelf-clip-320x240.mp4');
  fs.writeFileSync(clip, Buffer.from(require('./fixtures/video-320x240.b64.js'), 'base64'));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-2tab-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '1', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'https://localhost:' + server.address().port + '/';
  const browser = await chromium.launch({ args: ['--ignore-certificate-errors'] });
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
  const A = await ctx.newPage();
  const B = await ctx.newPage();
  try {
    await A.goto(base, { waitUntil: 'load' });
    await B.goto(base, { waitUntil: 'load' });
    assert.ok(await openCard(A), 'the shelf card opens');
    const chooser = A.waitForEvent('filechooser', { timeout: 10000 });
    await A.evaluate(() => { const b = document.getElementById('offlinePick432'); if (b) b.click(); });
    await (await chooser).setFiles(clip);
    await A.waitForTimeout(2500);
    const read = () => A.evaluate(async () => {
      const d = Array.from(document.querySelectorAll('details')).find((x) => /Offline file shelf/i.test(x.textContent || ''));
      if (d) { d.open = false; d.open = true; d.dispatchEvent(new Event('toggle')); }
      await new Promise((r) => setTimeout(r, 800));
      const healths = Array.from(document.querySelectorAll('.offline-health437')).map((h) => ({ hidden: h.hidden, shown: h.offsetParent !== null, text: h.textContent.slice(0, 40) }));
      const buttons = Array.from(document.getElementById('offlineRows432').querySelectorAll('button')).map((b) => b.textContent.trim());
      return { healths, count: (document.getElementById('offlineCount432') || {}).textContent, rows: Array.from(document.querySelectorAll('#offlineRows432 article strong')).map((x) => x.textContent), buttons, bytes: window.__vpShelfBytes432 };
    });
    const healthy = await read();
    assert.deepEqual(healthy.rows, ['shelf-clip-320x240.mp4'], 'a healthy copy is listed: ' + JSON.stringify(healthy));
    assert.equal(healthy.healths.every((h) => h.shown === false), true, 'a healthy copy carries no health line: ' + JSON.stringify(healthy.healths));
    assert.ok(/Offline files: 1/.test(healthy.count), 'a healthy copy is counted: ' + JSON.stringify(healthy.count));
    assert.ok(healthy.bytes > 0, 'a healthy copy reports its bytes: ' + JSON.stringify(healthy.bytes));
    const dropped = await A.evaluate(async () => {
      const db = await new Promise((res, rej) => { const r = indexedDB.open('vp-offline-media432.v1'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
      const tx = db.transaction('files', 'readwrite');
      const keys = await new Promise((res) => { const q = tx.objectStore('files').getAllKeys(); q.onsuccess = () => res(q.result); q.onerror = () => res([]); });
      for (const k of keys) tx.objectStore('files').delete(k);
      await new Promise((r) => { tx.oncomplete = r; tx.onerror = r; });
      return keys.length;
    });
    console.log('dropped blobs: ' + dropped);
    const broken = await read();
    assert.equal(broken.rows.length, 1, 'the row stays so the file can be re-saved: ' + JSON.stringify(broken.rows));
    assert.equal(broken.healths.some((h) => h.shown === true && /missing or incomplete/i.test(h.text)), true, 'the broken copy says so where it can be seen: ' + JSON.stringify(broken.healths));
    assert.ok(/Offline files: 0/.test(broken.count), 'a broken copy is not counted as saved: ' + JSON.stringify(broken.count));
    assert.equal(broken.bytes, 0, 'a broken copy reports no bytes: ' + JSON.stringify(broken.bytes));
    const chooser2 = A.waitForEvent('filechooser', { timeout: 10000 });
    await A.evaluate(() => { const b = document.getElementById('offlinePick432'); if (b) b.click(); });
    await (await chooser2).setFiles(clip);
    await A.waitForTimeout(3000);
    const fixed = await read();
    assert.equal(fixed.healths.every((h) => h.shown === false), true, 're-saving the same file clears the health line: ' + JSON.stringify(fixed.healths));
    assert.ok(/Offline files: 1/.test(fixed.count), 'the re-saved copy is counted again: ' + JSON.stringify(fixed.count));
    assert.ok(fixed.bytes > 0, 'the re-saved copy reports its bytes again: ' + JSON.stringify(fixed.bytes));
    console.log('PASS healthy, broken and repaired copies each say what they are');
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.log('FAILED ' + (e && e.message || e)); process.exit(1); });
