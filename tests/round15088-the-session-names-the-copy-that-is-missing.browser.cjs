// Run: node tests/round15088-the-session-names-the-copy-that-is-missing.browser.cjs
// Round 15088 (w19): the offline session names the copy that is missing instead of leaving the person to find it.
// Measured with two files in the session and one blob deleted: the session line said "Files in this session: 2" with no
// hint, and "Open offline session" refused with "A saved copy may be missing or storage may be unavailable" - true, and a
// dead end. The refusal names the file now, and the session line counts the copies that are missing or incomplete.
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
    const one = path.join(os.tmpdir(), 'shelf-one-320x240.mp4');
    const two = path.join(os.tmpdir(), 'shelf-two-320x240.mp4');
    const bytes = Buffer.from(require('./fixtures/video-320x240.b64.js'), 'base64');
    fs.writeFileSync(one, bytes); fs.writeFileSync(two, bytes);
    for (const f of [one, two]) {
      const ch = A.waitForEvent('filechooser', { timeout: 10000 });
      await A.evaluate(() => { const b = document.getElementById('offlinePick432'); if (b) b.click(); });
      await (await ch).setFiles(f);
      await A.waitForTimeout(1600);
    }
    const readSession = () => A.evaluate(() => (document.getElementById('offlineSessionCount435') || {}).textContent || '');
    const openSession = () => A.evaluate(async () => {
      const btn = document.getElementById('offlineSessionOpen435');
      btn.click();
      await new Promise((r) => setTimeout(r, 1800));
      return { status: (document.getElementById('offlineStatus432') || {}).textContent || '', line: (document.getElementById('offlineSessionCount435') || {}).textContent || '' };
    });
    await A.evaluate(async () => {
      Array.from(document.querySelectorAll('#offlineRows432 input.offline-choose435')).forEach((b) => b.click());
      await new Promise((r) => setTimeout(r, 800));
    });
    const healthyLine = await readSession();
    assert.equal(/Missing or incomplete/.test(healthyLine), false, 'a healthy session says nothing about missing copies: ' + JSON.stringify(healthyLine));
    const healthyOpen = await openSession();
    assert.ok(/Offline session opened/.test(healthyOpen.status), 'a healthy session opens: ' + JSON.stringify(healthyOpen.status));
    assert.equal(/has no saved copy/.test(healthyOpen.status), false, 'a healthy open names no missing copy: ' + JSON.stringify(healthyOpen.status));
    const broke = await A.evaluate(async () => {
      const db = await new Promise((res, rej) => { const r = indexedDB.open('vp-offline-media432.v1'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
      const tx = db.transaction('meta', 'readonly');
      const metas = await new Promise((res) => { const q = tx.objectStore('meta').getAll(); q.onsuccess = () => res(q.result); q.onerror = () => res([]); });
      const victim = metas[0];
      const tx2 = db.transaction('files', 'readwrite');
      tx2.objectStore('files').delete(victim.id);
      await new Promise((r) => { tx2.oncomplete = r; tx2.onerror = r; });
      return victim.name;
    });
    const brokenOpen = await openSession();
    assert.ok(brokenOpen.status.indexOf(broke) !== -1, 'the refusal names the file with no saved copy (' + broke + '): ' + JSON.stringify(brokenOpen.status));
    assert.ok(/has no saved copy/.test(brokenOpen.status), 'the refusal says what is wrong: ' + JSON.stringify(brokenOpen.status));
    assert.ok(/Missing or incomplete saved copies: 1/.test(brokenOpen.line), 'the session line counts the broken copy: ' + JSON.stringify(brokenOpen.line));
    console.log('PASS the session names the copy that is missing (' + broke + ') and counts it');
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.log('FAILED ' + (e && e.message || e)); process.exit(1); });
