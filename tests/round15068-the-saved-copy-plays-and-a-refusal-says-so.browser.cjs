// Run: node tests/round15068-the-saved-copy-plays-and-a-refusal-says-so.browser.cjs
// Round 15068 (w19): the shelf keeps two promises about the bytes it holds. "Open offline copy" plays the saved copy -
// measured: the player (#lpVideo) loads it from a blob: with readyState 4 and its duration, and the time runs. And when
// the store refuses the write (QuotaExceededError on the files store) the card says so and keeps no row and no count:
// "Saved: 0. Already saved: 0. Not saved: 1. ... Originals are unchanged." Nothing here is a fix; it pins what is true
// today so a later change cannot quietly break either promise.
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
    // 1. the saved copy plays
    assert.ok(await openCard(A), 'the shelf card opens');
    const fixture = path.join(os.tmpdir(), 'shelf-fixture-320x240.mp4');
    fs.writeFileSync(fixture, Buffer.from(require('./fixtures/video-320x240.b64.js'), 'base64'));
    const chooser = A.waitForEvent('filechooser', { timeout: 10000 });
    await A.evaluate(() => { const b = document.getElementById('offlinePick432'); if (b) b.click(); });
    await (await chooser).setFiles(fixture);
    await A.waitForTimeout(3000);
    const played = await A.evaluate(async () => {
      const rows = document.getElementById('offlineRows432');
      const open = Array.from(rows.querySelectorAll('button')).find((b) => /Open offline copy/i.test(b.textContent));
      if (!open) return { opened: false };
      open.click();
      await new Promise((r) => setTimeout(r, 2000));
      const v = document.getElementById('lpVideo');
      if (v && v.play) { try { await v.play(); } catch (e) {} }
      const t0 = v ? v.currentTime : null;
      await new Promise((r) => setTimeout(r, 1500));
      return { opened: true, src: v ? String(v.currentSrc || v.src) : '', ready: v ? v.readyState : null, dur: v ? v.duration : null, t0, t1: v ? v.currentTime : null };
    });
    assert.ok(played.opened, 'the row offers Open offline copy');
    assert.ok(/^blob:/.test(played.src), 'the saved copy is opened from a blob: ' + JSON.stringify(played.src));
    assert.ok(played.ready > 0, 'the opened copy has data: ' + JSON.stringify(played));
    assert.ok(played.dur > 0, 'the opened copy knows its length: ' + JSON.stringify(played.dur));
    assert.ok(played.t1 > played.t0, 'the opened copy plays on: ' + JSON.stringify([played.t0, played.t1]));

    // 2. a store that refuses the write says so and keeps nothing
    const ctx2 = await browser.newContext({ ignoreHTTPSErrors: true });
    const C = await ctx2.newPage();
    try {
      await C.addInitScript(() => {
        const origPut = IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put = function () {
          if (this.name === 'files') throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
          return origPut.apply(this, arguments);
        };
      });
      await C.goto(base, { waitUntil: 'load' });
      assert.ok(await openCard(C), 'the refusing tab opens the shelf card');
      const chooser2 = C.waitForEvent('filechooser', { timeout: 10000 });
      await C.evaluate(() => { const b = document.getElementById('offlinePick432'); if (b) b.click(); });
      await (await chooser2).setFiles(fixture);
      await C.waitForTimeout(3000);
      const refused = await C.evaluate(() => ({
        status: (document.getElementById('offlineStatus432') || {}).textContent || '',
        count: (document.getElementById('offlineCount432') || {}).textContent || '',
        rows: Array.from(document.querySelectorAll('#offlineRows432 article strong')).map((x) => x.textContent),
        bytes: window.__vpShelfBytes432
      }));
      assert.ok(/Not saved: 1/.test(refused.status), 'a refused write is reported as not saved: ' + JSON.stringify(refused.status));
      assert.deepEqual(refused.rows, [], 'a refused write leaves no row: ' + JSON.stringify(refused.rows));
      assert.equal(/Offline files: 1/.test(refused.count), false, 'a refused write is not counted: ' + JSON.stringify(refused.count));
      assert.equal(refused.bytes, 0, 'a refused write reports no bytes: ' + JSON.stringify(refused.bytes));
      console.log('PASS the saved copy plays (ready ' + played.ready + ', ' + played.t0.toFixed(2) + ' -> ' + played.t1.toFixed(2) + ') and a refused write says Not saved');
    } finally { await ctx2.close(); }
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.log('FAILED ' + (e && e.message || e)); process.exit(1); });
