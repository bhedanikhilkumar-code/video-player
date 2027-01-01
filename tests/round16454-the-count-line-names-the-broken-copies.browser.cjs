// Round 16455 (w14): the shelf's count line says how many copies need saving again, instead of reading as an empty shelf.
//
// Worker 14. Measured on the base: with the shelf's only copy broken (its bytes gone, the row and its health line still
// there, the chip reading "Remove the broken copies (1)"), the line above them read "Offline files: 0 · 0.0 KB of 250 MB".
// One card, two numbers for one fact: the chip counted one broken copy and the line counted none, so the person whose
// only copy broke read that the shelf holds nothing. The line keeps counting the copies that can be played (that is what
// the 250 MB cap is about) and now names the ones it is not counting. Re-saving the original repairs the row and the
// sentence goes with it.
//
// Run with: node tests/round16454-the-count-line-names-the-broken-copies.browser.cjs
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
const BROKEN = 'broken cop';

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
  const rows = Array.from(document.querySelectorAll('#offlineRows432 .offline-row432')).map((r) => ({
    name: ((r.querySelector('strong') || {}).textContent || '').trim(),
    health: (() => { const h = r.querySelector('.offline-health437'); return h ? !h.hidden : null; })(),
  }));
  const chip = document.getElementById('offlineClearBroken10511');
  return { count: g('offlineCount432'), status: g('offlineStatus432'), rows, chip: chip ? { hidden: chip.hidden, text: (chip.textContent || '').trim() } : null };
});

async function breakFirst(p) {
  return p.evaluate(() => new Promise((res) => {
    const r = indexedDB.open('vp-offline-media432.v1');
    r.onsuccess = () => {
      const db = r.result;
      const tx = db.transaction(['meta', 'files'], 'readonly');
      const m = tx.objectStore('meta').getAll();
      tx.oncomplete = () => {
        const metas = m.result || [];
        if (!metas.length) { res('no-meta'); db.close(); return; }
        const tx2 = db.transaction('files', 'readwrite');
        tx2.objectStore('files').delete(metas[0].id);
        tx2.oncomplete = () => { res(metas[0].name); db.close(); };
        tx2.onerror = () => { res('del-error'); db.close(); };
      };
      tx.onerror = () => { res('read-error'); db.close(); };
    };
    r.onerror = () => res('open-error');
  }));
}

async function boot(browser, origin) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
  await p.waitForTimeout(2500);
  await p.evaluate(() => { const c = document.getElementById('offlineShelf432'); if (c) c.open = true; });
  return p;
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-brokencount-'));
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
  try {
    const p = await boot(browser, origin);
    // The same file picked twice has to keep the same lastModified, or the app reads the second pick as a new file (the
    // duplicate key is name|size|lastModified): a buffer upload gets a fresh one, so the file is written once and picked
    // by path both times, which is what a person does when they re-save the original.
    const same = path.join(tmp, 'keep.mp4');
    fs.writeFileSync(same, Buffer.alloc(2 * 1024 * 1024, 11));
    await p.setInputFiles('#offlineFiles432', same);
    await p.waitForFunction(() => { const s = document.getElementById('offlineStatus432'); return s && /^Saved: 1\./.test((s.textContent || '').trim()); }, null, { timeout: 60000 });
    await p.waitForTimeout(1200);
    const saved = await shelf(p);
    assert.ok(/^Offline files: 1/.test(saved.count || '') && saved.count.indexOf(BROKEN) < 0,
      'setup: one healthy copy and no broken sentence: ' + JSON.stringify(saved));

    const broke = await breakFirst(p);
    assert.ok(broke === 'keep.mp4', 'setup: the copy lost its bytes: ' + JSON.stringify(broke));
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await p.waitForTimeout(2500);
    await p.evaluate(() => { const c = document.getElementById('offlineShelf432'); if (c) c.open = true; });
    await p.waitForTimeout(1500);
    const broken = await shelf(p);

    // (a) the line names the copy it is not counting, and the chip beside it counts the same one
    assert.ok(broken.rows.length === 1 && broken.rows[0].health === true, 'setup: the broken row is still listed: ' + JSON.stringify(broken));
    assert.ok(broken.count && broken.count.indexOf(BROKEN) >= 0,
      '(a) the count line names the broken copy instead of reading as an empty shelf: ' + JSON.stringify(broken));
    assert.ok(/1 broken copy/.test(broken.count), '(a) and says how many: ' + JSON.stringify(broken));
    assert.ok(/^Offline files: 0/.test(broken.count),
      '(a) the playable count still counts the playable copies, so the 250 MB line stays true: ' + JSON.stringify(broken));
    console.log('(a) PASS - ' + broken.count);

    // (b) re-saving the original repairs the row and the sentence goes with it
    await p.setInputFiles('#offlineFiles432', same);
    await p.waitForFunction(() => { const s = document.getElementById('offlineStatus432'); return s && /^Saved:/.test((s.textContent || '').trim()); }, null, { timeout: 60000 });
    await p.waitForTimeout(2000);
    const repaired = await shelf(p);
    assert.ok(repaired.rows.length === 1 && repaired.rows[0].health === false,
      '(b) the re-saved copy is healthy again: ' + JSON.stringify(repaired));
    assert.ok(repaired.count.indexOf(BROKEN) < 0 && /^Offline files: 1 · 2\.0 MB/.test(repaired.count || ''),
      '(b) and the broken sentence is gone with the breakage: ' + JSON.stringify(repaired));
    console.log('(b) PASS - ' + repaired.count);
  } finally {
    await browser.close();
    await new Promise(r => server.close(r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch((e) => { console.error('FAIL ' + String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
