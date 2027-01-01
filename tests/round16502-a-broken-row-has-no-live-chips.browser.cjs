// Round 16502 (w14): a row whose saved copy is gone has no live chips, and says why.
//
// Worker 14. Measured on the base: with one copy's bytes gone, that row kept "Open offline copy" and "Download saved device
// copy" enabled, so pressing either answered "That offline copy could not be opened. Save the original file again." and "This
// saved copy could not be downloaded..." - true sentences, and two presses that could never work, beside a health line that
// already said the copy was missing. Both chips are disabled now and carry the health line's own sentence as the reason; the
// healthy row's chips still work, and its download hands back its bytes.
//
// Run with: node tests/round16502-a-broken-row-has-no-live-chips.browser.cjs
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

const rows = (p) => p.evaluate(() => Array.from(document.querySelectorAll('#offlineRows432 .offline-row432')).map((r) => {
  const open = r.querySelector('.offline-open432');
  const dl = r.querySelector('.offline-export435');
  const why = (b) => { const id = b && b.getAttribute('aria-describedby'); const e = id ? document.getElementById(id) : null; return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : null; };
  return { name: ((r.querySelector('strong') || {}).textContent || '').trim(),
    health: (() => { const h = r.querySelector('.offline-health437'); return h ? !h.hidden : null; })(),
    openDisabled: open ? open.disabled : null, openWhy: why(open),
    downloadDisabled: dl ? dl.disabled : null, downloadWhy: why(dl) };
}));

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-brokenchips-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = 'https://localhost:' + server.address().port;
  const a = path.join(tmp, 'aa.mp4'), bfile = path.join(tmp, 'bb.mp4');
  fs.writeFileSync(a, Buffer.alloc(1048576, 3));
  fs.writeFileSync(bfile, Buffer.alloc(2097152, 5));
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome', headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost'],
  });
  try {
    const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 }, acceptDownloads: true });
    const p = await ctx.newPage();
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await p.waitForTimeout(2500);
    await p.evaluate(() => { const c = document.getElementById('offlineShelf432'); if (c) c.open = true; });
    await p.setInputFiles('#offlineFiles432', [a, bfile]);
    await p.waitForFunction(() => { const s = document.getElementById('offlineStatus432'); return s && /^Saved: 2\./.test((s.textContent || '').trim()); }, null, { timeout: 90000 });
    await p.waitForTimeout(1200);
    const victim = await p.evaluate(() => new Promise((res) => {
      const r = indexedDB.open('vp-offline-media432.v1');
      r.onsuccess = () => { const db = r.result; const tx = db.transaction('meta', 'readonly'); const m = tx.objectStore('meta').getAll();
        tx.oncomplete = () => { const metas = m.result || []; const v = metas.find((x) => x.name === 'aa.mp4');
          const tx2 = db.transaction('files', 'readwrite'); tx2.objectStore('files').delete(v.id);
          tx2.oncomplete = () => { res(v.name); db.close(); }; }; };
    }));
    assert.ok(victim === 'aa.mp4', 'setup: the 1 MB copy lost its bytes: ' + JSON.stringify(victim));
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await p.waitForTimeout(2500);
    await p.evaluate(() => { const c = document.getElementById('offlineShelf432'); if (c) c.open = true; });
    await p.waitForTimeout(1500);
    const got = await rows(p);
    const broken = got.find((r) => r.name === 'aa.mp4');
    const healthy = got.find((r) => r.name === 'bb.mp4');
    assert.ok(broken && healthy && broken.health === true, 'setup: one broken row and one healthy row: ' + JSON.stringify(got));

    // (a) the broken row's two chips are disabled and each says why
    assert.ok(broken.openDisabled === true && broken.downloadDisabled === true,
      '(a) both chips on the broken row are disabled: ' + JSON.stringify(broken));
    assert.ok(/missing or incomplete/i.test(broken.openWhy || '') && /missing or incomplete/i.test(broken.downloadWhy || ''),
      '(a) and each carries the row\'s own reason: ' + JSON.stringify(broken));
    console.log('(a) PASS - ' + broken.openWhy);

    // (b) the healthy row keeps both chips live, and its download still hands back its bytes
    assert.ok(healthy.openDisabled === false && healthy.downloadDisabled === false,
      '(b) the healthy row\'s chips still work: ' + JSON.stringify(healthy));
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }),
      p.evaluate(() => { const row = Array.from(document.querySelectorAll('#offlineRows432 .offline-row432')).find((r) => ((r.querySelector('strong') || {}).textContent || '').trim() === 'bb.mp4'); const b = row && row.querySelector('.offline-export435'); if (b) b.click(); })]);
    const out = path.join(tmp, 'got.mp4'); await dl.saveAs(out);
    assert.ok(fs.statSync(out).size === 2097152 && fs.readFileSync(out).equals(fs.readFileSync(bfile)),
      '(b) and the download is the healthy copy byte for byte: ' + fs.statSync(out).size);
    console.log('(b) PASS - ' + dl.suggestedFilename() + ' ' + fs.statSync(out).size);
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch((e) => { console.error('FAIL ' + String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
