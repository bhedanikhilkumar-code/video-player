// Run: node tests/round15048-the-shelf-card-follows-another-tab.browser.cjs
// Round 15048 (w19): a shelf card that is already open follows a save or a remove made in another tab. The shelf lives
// in IndexedDB and an IndexedDB write fires no storage event, so the other tab's open card kept its rows and its count
// line - measured with two tabs in one context: one saved a file and the other card still said "No offline files yet."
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
    assert.ok(await openCard(A), 'the first tab has the shelf card');
    assert.ok(await openCard(B), 'the second tab has the shelf card');
    assert.deepEqual(await shelfRows(B), [], 'the second tab starts with an empty shelf');
    const chooser = A.waitForEvent('filechooser', { timeout: 10000 });
    await A.evaluate(() => { const b = document.getElementById('offlinePick432'); if (b) b.click(); });
    await (await chooser).setFiles(clip);
    let sawIt = null;
    const started = Date.now();
    for (let i = 0; i < 40; i++) {
      const rows = await shelfRows(B);
      if (rows.some((n) => /shelf-clip-320x240/.test(n))) { sawIt = Date.now() - started; break; }
      await B.waitForTimeout(100);
    }
    assert.ok(sawIt !== null, 'the second tab shows the file the first tab saved');
    const countB = await B.evaluate(() => (document.getElementById('offlineCount432') || {}).textContent || '');
    assert.ok(/Offline files: 1/.test(countB), 'the second tab counts the saved file: ' + JSON.stringify(countB));
    // the first tab removes it: the row chip arms, the confirm chip carries its own words
    await A.evaluate(() => {
      const rows = document.getElementById('offlineRows432');
      const rm = Array.from(rows.querySelectorAll('button')).find((b) => /Remove offline copy/i.test(b.textContent));
      if (rm) rm.click();
    });
    await A.waitForTimeout(700);
    const confirmed = await A.evaluate(() => {
      const chips = Array.from(document.querySelectorAll('button')).filter((b) => b.offsetParent !== null && /^Remove offline copy$/i.test(b.textContent.trim()));
      const chip = chips[chips.length - 1];
      if (!chip) return false;
      chip.click();
      return true;
    });
    assert.ok(confirmed, 'the remove asked for its own confirmation');
    let gone = null;
    const started2 = Date.now();
    for (let i = 0; i < 50; i++) {
      const rows = await shelfRows(B);
      if (!rows.some((n) => /shelf-clip-320x240/.test(n))) { gone = Date.now() - started2; break; }
      await B.waitForTimeout(100);
    }
    assert.ok(gone !== null, 'the second tab drops the copy the first tab removed');
    const countAfter = await B.evaluate(() => (document.getElementById('offlineCount432') || {}).textContent || '');
    assert.equal(/Offline files: 1/.test(countAfter), false, 'the second tab stops counting the removed copy: ' + JSON.stringify(countAfter));
    console.log('PASS the open shelf card follows a save in ' + sawIt + ' ms and a remove in ' + gone + ' ms');
    process.exit(0);
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.log('FAILED ' + (e && e.message || e)); process.exit(1); });
