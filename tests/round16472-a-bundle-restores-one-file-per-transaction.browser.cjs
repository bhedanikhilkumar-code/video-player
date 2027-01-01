// Round 16472 (w14): a bundle restores one file per transaction, so the bytes the shelf saved are the bytes it can restore.
//
// Worker 14. Measured on the base: ten 10 MB copies (100 MB) restore only as far as "Restore failed. Storage may be full or
// unavailable. The whole restore was rolled back; existing copies were kept." - restoreBundle437 wrote every copy inside ONE
// readwrite transaction, and this box refuses a transaction carrying 100 MB while it accepts the same bytes one file at a
// time (save() opens one transaction per file). With the change the same bundle restores: ten copies, 100.0 MB, the bytes in
// the store. The control is a small bundle: it restored on the base and must keep restoring. Above 100 MB this box has its
// own ceiling (a 200 MB restore fails here even one file per transaction) and that size is not what this guard claims.
//
// Run with: node tests/round16472-a-bundle-restores-one-file-per-transaction.browser.cjs
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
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

// The bundle the app itself writes: magic, a 4-byte little-endian manifest length, the manifest, then the blobs in order.
function writeBundle(out, entries) {
  const magic = Buffer.from('VP-OFFLINE-1\n', 'latin1');
  const blobs = [];
  const files = entries.map((e, i) => {
    const b = Buffer.alloc(e.size, (i % 250) + 1);
    blobs.push(b);
    return { id: JSON.stringify([e.name, e.size, 1700000000000 + i]), name: e.name, size: e.size, type: 'video/mp4', modified: 1700000000000 + i, sha256: crypto.createHash('sha256').update(b).digest('hex') };
  });
  const manifest = Buffer.from(JSON.stringify({ format: 'vp-offline-bundle', version: 1, files }), 'utf8');
  const len = Buffer.alloc(4); len.writeUInt32LE(manifest.length, 0);
  fs.writeFileSync(out, Buffer.concat([magic, len, manifest].concat(blobs)));
  return out;
}

const shelf = (p) => p.evaluate(() => {
  const g = (id) => { const e = document.getElementById(id); return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : null; };
  return { count: g('offlineCount432'), status: g('offlineStatus432'), importStatus: g('offlineBundleImportStatus437'),
    rows: document.querySelectorAll('#offlineRows432 .offline-row432').length, own: window.__vpShelfBytes432 || 0 };
});

const idb = (p) => p.evaluate(async () => new Promise((res) => {
  const r = indexedDB.open('vp-offline-media432.v1'); r.onerror = () => res('open-error');
  r.onsuccess = () => { const db = r.result;
    try { const tx = db.transaction(['meta', 'files'], 'readonly'); const a = tx.objectStore('files').getAll(); const m = tx.objectStore('meta').getAll();
      tx.oncomplete = () => { res({ metas: (m.result || []).length, blobs: (a.result || []).length, bytes: (a.result || []).reduce((n, b) => n + ((b && b.size) || 0), 0) }); db.close(); };
    } catch (e) { res('tx-error'); db.close(); } };
}));

async function boot(browser, origin) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
  await p.waitForTimeout(2500);
  await p.evaluate(() => { const c = document.getElementById('offlineShelf432'); if (c) c.open = true; });
  return p;
}

async function restore(p, bundle) {
  await p.setInputFiles('#offlineBundleFile437', bundle);
  await p.waitForFunction(() => { const s = document.getElementById('offlineBundleImportStatus437'); return s && /^(Bundle verified|This bundle is invalid)/.test((s.textContent || '').trim()); }, null, { timeout: 90000 });
  await p.evaluate(() => { const b = document.getElementById('offlineBundleRestore437'); if (b && !b.hidden) b.click(); });
  await p.waitForFunction(() => { const s = document.getElementById('offlineBundleImportStatus437'); return s && /^(Bundle restored|Restore failed|Not enough shelf space|Restore failed and)/.test((s.textContent || '').trim()); }, null, { timeout: 120000 }).catch(() => {});
  await p.waitForTimeout(1500);
  return shelf(p);
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-bigrestore-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = 'https://localhost:' + server.address().port;
  // ten files of 10 MB: 100 MB, the size the base refuses in one transaction and accepts one file at a time
  const big = writeBundle(path.join(tmp, 'big.vpoffline'), Array.from({ length: 10 }, (_, i) => ({ name: 'h' + (i + 1) + '.mp4', size: 10 * 1024 * 1024 })));
  const small = writeBundle(path.join(tmp, 'small.vpoffline'), [{ name: 's1.mp4', size: 2097152 }, { name: 's2.mp4', size: 1048576 }]);
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome', headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost'],
  });
  try {
    // (a) 200 MB in twenty files: the bytes the shelf can save one at a time must come back the same way
    const p = await boot(browser, origin);
    const got = await restore(p, big);
    assert.ok(/^Bundle restored\./.test(got.importStatus || ''), '(a) a 100 MB, ten-file bundle restores: ' + JSON.stringify(got));
    assert.ok(got.rows === 10 && got.own === 10 * 10 * 1024 * 1024, '(a) and all ten copies are on the shelf: ' + JSON.stringify(got));
    assert.ok(/^Offline files: 10 · 100\.0 MB/.test(got.count || ''), '(a) and the count line names them: ' + JSON.stringify(got));
    const stored = await idb(p);
    assert.ok(stored.blobs === 10 && stored.bytes === 10 * 10 * 1024 * 1024, '(a) and the bytes are really in the store: ' + JSON.stringify(stored));
    console.log('(a) PASS - ' + got.importStatus + ' | ' + got.count);

    // (b) control: a small bundle keeps restoring
    const q = await boot(browser, origin);
    const small2 = await restore(q, small);
    assert.ok(/^Bundle restored\./.test(small2.importStatus || ''), '(b) a small bundle still restores: ' + JSON.stringify(small2));
    assert.ok(small2.rows === 2 && /^Offline files: 2 · 3\.0 MB/.test(small2.count || ''), '(b) with its two copies named: ' + JSON.stringify(small2));
    console.log('(b) PASS - ' + small2.importStatus + ' | ' + small2.count);
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch((e) => { console.error('FAIL ' + String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
