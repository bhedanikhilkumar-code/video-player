// Round 16494 (w14): the "Remove all offline copies" confirm names the bytes this device holds, not the bytes its rows remember.
//
// Worker 14. Measured on the base: with one 1 MB copy broken (its bytes gone, its row still on the shelf) and one 2 MB copy
// healthy, the shelf line read "Offline files: 1 · 2.0 MB of 250 MB · 1 broken copy needs saving again." and the confirm over
// it asked to "Remove all 2 offline copies (3.0 MB)?" - a size the device does not hold, in the one prompt where the number is
// the reason to agree. The count still counts the rows the press will remove; the size now counts the bytes that exist.
//
// Run with: node tests/round16494-the-remove-all-confirm-names-the-bytes-that-exist.browser.cjs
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
  const p = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  try {
    const b = fs.readFileSync(path.join(root, p));
    res.setHeader('content-type', TYPES[path.extname(p)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(); }
}

const shelf = (p) => p.evaluate(() => {
  const g = (id) => { const e = document.getElementById(id); return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : null; };
  return { count: g('offlineCount432'), status: g('offlineStatus432'),
    rows: Array.from(document.querySelectorAll('#offlineRows432 .offline-row432')).map((r) => ((r.querySelector('strong') || {}).textContent || '').trim()) };
});

const ask = (p) => p.evaluate(() => {
  const card = document.querySelector('#vpAskBg .vp-ask-card');
  const open = !!card && !!document.getElementById('vpAskBg') && !document.getElementById('vpAskBg').hidden && card.getBoundingClientRect().height > 0;
  return { open, text: open ? (card.textContent || '').replace(/\s+/g, ' ').trim() : '',
    buttons: open ? Array.from(card.querySelectorAll('button')).map((b) => (b.textContent || '').trim()) : [] };
});

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-rmall-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = 'https://localhost:' + server.address().port;
  const a = path.join(tmp, 'aa.mp4'), bfile = path.join(tmp, 'bb.mp4');
  fs.writeFileSync(a, Buffer.alloc(1048576, 3));   // 1 MB
  fs.writeFileSync(bfile, Buffer.alloc(2097152, 5)); // 2 MB
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome', headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost'],
  });
  try {
    const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage();
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await p.waitForTimeout(2500);
    await p.evaluate(() => { const c = document.getElementById('offlineShelf432'); if (c) c.open = true; });
    await p.setInputFiles('#offlineFiles432', [a, bfile]);
    await p.waitForFunction(() => { const s = document.getElementById('offlineStatus432'); return s && /^Saved: 2\./.test((s.textContent || '').trim()); }, null, { timeout: 90000 });
    await p.waitForTimeout(1200);
    // one copy loses its bytes: its row stays, and the shelf line says so
    const victim = await p.evaluate(() => new Promise((res) => {
      const r = indexedDB.open('vp-offline-media432.v1');
      r.onsuccess = () => { const db = r.result; const tx = db.transaction('meta', 'readonly'); const m = tx.objectStore('meta').getAll();
        tx.oncomplete = () => { const metas = m.result || []; const v = metas.find((x) => x.name === 'aa.mp4'); const tx2 = db.transaction('files', 'readwrite');
          tx2.objectStore('files').delete(v.id); tx2.oncomplete = () => { res(v.name); db.close(); }; }; };
    }));
    assert.ok(victim === 'aa.mp4', 'setup: the 1 MB copy lost its bytes: ' + JSON.stringify(victim));
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await p.waitForTimeout(2500);
    await p.evaluate(() => { const c = document.getElementById('offlineShelf432'); if (c) c.open = true; });
    await p.waitForTimeout(1200);
    const before = await shelf(p);
    assert.ok(/^Offline files: 1 · 2\.0 MB/.test(before.count || ''), 'setup: the line counts the copy that exists: ' + JSON.stringify(before));

    // (a) the confirm names the bytes that exist, and still counts both rows it will remove
    await p.evaluate(() => { const b = document.getElementById('offlineClearAll8129'); if (b && !b.hidden) b.click(); });
    await p.waitForTimeout(1500);
    const q = await ask(p);
    assert.ok(q.open, '(a) "Remove all offline copies" asks first: ' + JSON.stringify({ q, before }));
    assert.ok(/\(2\.0 MB\)/.test(q.text), '(a) the confirm names the 2.0 MB this device holds: ' + JSON.stringify(q));
    assert.ok(!/\(3\.0 MB\)/.test(q.text), '(a) and not the 3.0 MB its rows remember: ' + JSON.stringify(q));
    assert.ok(/Remove all 2 offline copies/.test(q.text), '(a) while still counting the two rows it will remove: ' + JSON.stringify(q));
    console.log('(a) PASS - ' + q.text);

    // (b) Cancel keeps everything, so the number was the only thing that changed
    await p.evaluate(() => { const card = document.querySelector('#vpAskBg .vp-ask-card'); if (!card) return; const b = Array.from(card.querySelectorAll('button')).find((x) => /^Cancel$/.test((x.textContent || '').trim())); if (b) b.click(); });
    await p.waitForTimeout(1500);
    const after = await shelf(p);
    assert.ok(after.rows.length === 2 && after.count === before.count, '(b) Cancel leaves both rows and the line as they were: ' + JSON.stringify(after));
    console.log('(b) PASS - ' + after.count);
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch((e) => { console.error('FAIL ' + String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
