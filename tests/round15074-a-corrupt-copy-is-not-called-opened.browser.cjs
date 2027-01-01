// Run: node tests/round15074-a-corrupt-copy-is-not-called-opened.browser.cjs
// Round 15074 (w19): a saved copy the player cannot read is not called opened. Measured: with the stored bytes replaced by
// zeros of the same length the row stayed healthy (the shelf checks size, not bytes), the card said "Opened offline copy.
// Press Play if playback does not start." and the player failed with MEDIA_ERR_SRC_NOT_SUPPORTED - nothing on screen said
// so. The open now watches the player once and says the copy could not be played.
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
    const fixture = path.join(os.tmpdir(), 'shelf-fixture-320x240.mp4');
    fs.writeFileSync(fixture, Buffer.from(require('./fixtures/video-320x240.b64.js'), 'base64'));
    const chooser = A.waitForEvent('filechooser', { timeout: 10000 });
    await A.evaluate(() => { const b = document.getElementById('offlinePick432'); if (b) b.click(); });
    await (await chooser).setFiles(fixture);
    await A.waitForTimeout(2500);
    const corrupt = await A.evaluate(async () => {
      const db = await new Promise((res, rej) => { const r = indexedDB.open('vp-offline-media432.v1'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
      const tx = db.transaction('files', 'readwrite');
      const store = tx.objectStore('files');
      const keys = await new Promise((res) => { const q = store.getAllKeys(); q.onsuccess = () => res(q.result); q.onerror = () => res([]); });
      const vals = await new Promise((res) => { const q = store.getAll(); q.onsuccess = () => res(q.result); q.onerror = () => res([]); });
      for (let i = 0; i < keys.length; i++) {
        const size = vals[i] && vals[i].size;
        const junk = new Blob([new Uint8Array(size)], { type: vals[i].type });
        store.put(junk, keys[i]);
      }
      await new Promise((r) => { tx.oncomplete = r; tx.onerror = r; });
      const d = Array.from(document.querySelectorAll('details')).find((x) => /Offline file shelf/i.test(x.textContent || ''));
      if (d) { d.open = false; d.open = true; d.dispatchEvent(new Event('toggle')); }
      await new Promise((r) => setTimeout(r, 900));
      const rows = document.getElementById('offlineRows432');
      const healths = Array.from(document.querySelectorAll('.offline-health437')).map((h) => ({ shown: h.offsetParent !== null }));
      const open = Array.from(rows.querySelectorAll('button')).find((b) => /Open offline copy/i.test(b.textContent));
      const before = (document.getElementById('offlineStatus432') || {}).textContent;
      if (open) open.click();
      await new Promise((r) => setTimeout(r, 2500));
      const v = document.getElementById('lpVideo');
      return { healths, count: (document.getElementById('offlineCount432') || {}).textContent, before, after: (document.getElementById('offlineStatus432') || {}).textContent, src: v ? String(v.currentSrc || v.src).slice(0, 12) : null, ready: v ? v.readyState : null, err: v && v.error ? v.error.code : null, playerError: (document.getElementById('playerError') || {}).textContent };
    });
    assert.equal(/Opened offline copy/.test(corrupt.after) && !/could not be played/i.test(corrupt.after), false, 'the card does not claim a broken copy opened: ' + JSON.stringify(corrupt.after));
    assert.ok(/could not be played/i.test(corrupt.after), 'the card says the copy could not be played: ' + JSON.stringify(corrupt.after));
    console.log('PASS a same-size corrupt copy is not called opened (' + JSON.stringify(corrupt.after) + ')');
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.log('FAILED ' + (e && e.message || e)); process.exit(1); });
