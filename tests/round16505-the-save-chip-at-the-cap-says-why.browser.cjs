const { chromium } = require('playwright');
const https = require('node:https'); const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path');
const crypto = require('node:crypto'); const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp' };
function serve(req, res) { const url = new URL(req.url, 'http://localhost'); const p = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname);
  try { const b = fs.readFileSync(path.join(root, p)); res.setHeader('content-type', TYPES[path.extname(p)] || 'application/octet-stream'); res.setHeader('cache-control', 'no-cache'); res.end(b); } catch (e) { res.statusCode = 404; res.end(); } }
const log = (k, v) => console.log(k + ' ' + JSON.stringify(v));
const shelf = (p) => p.evaluate(() => { const g = (id) => { const e = document.getElementById(id); return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : null; };
  const rows = Array.from(document.querySelectorAll('#offlineRows432 .offline-row432')).map((r) => ({ name: ((r.querySelector('strong') || {}).textContent || '').trim(), size: ((r.querySelector('p.hint') || {}).textContent || '').trim(), health: (() => { const h = r.querySelector('.offline-health437'); return h ? !h.hidden : null; })() }));
  return { count: g('offlineCount432'), status: g('offlineStatus432'), rows, own: window.__vpShelfBytes432 || 0,
    bundleStatus: g('offlineBundleStatus437'), importStatus: g('offlineBundleImportStatus437'),
    review: Array.from(document.querySelectorAll('#offlineBundleReview437 li')).map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim()) }; });
const idb = (p) => p.evaluate(async () => new Promise((res) => { const r = indexedDB.open('vp-offline-media432.v1'); r.onerror = () => res('open-error');
  r.onsuccess = () => { const db = r.result; try { const tx = db.transaction(['meta','files'],'readonly'); const a = tx.objectStore('files').getAll(); const m = tx.objectStore('meta').getAll();
    tx.oncomplete = () => { res({ metas: (m.result||[]).length, blobs: (a.result||[]).length, bytes: (a.result||[]).reduce((n,b)=>n+((b&&b.size)||0),0) }); db.close(); }; } catch (e) { res('tx-error'); db.close(); } }; }));
async function boot(browser, origin) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 90000 });
  await p.waitForTimeout(2500);
  await p.evaluate(() => { const c = document.getElementById('offlineShelf432'); if (c) c.open = true; });
  return p;
}






(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-capguard-')); const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const origin = 'https://localhost:' + server.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--ignore-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost'].filter((a) => a !== '--ignore-dev-shm-usage') });
  const run = async (n) => {
    const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 } });
    await ctx.addInitScript((count) => { try { const many = [];
      for (let i = 1; i <= count; i++) many.push({ key: 'k' + i, name: 'S' + i, files: [{ id: JSON.stringify(['x' + i + '.mp4', 1000, 1]), name: 'x' + i + '.mp4' }] });
      localStorage.setItem('vp-offline-sessions435.v1', JSON.stringify(many)); } catch (e) {} }, n);
    const p = await ctx.newPage();
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await p.waitForTimeout(2500);
    await p.evaluate(() => { const c = document.getElementById('offlineShelf432'); if (c) c.open = true; const d = document.getElementById('offlineSaved435'); if (d) d.open = true; });
    await p.setInputFiles('#offlineFiles432', '/tmp/rs3/aa.mp4');
    await p.waitForFunction(() => { const s = document.getElementById('offlineStatus432'); return s && /^Saved: 1\./.test((s.textContent || '').trim()); }, null, { timeout: 90000 });
    await p.waitForTimeout(1200);
    await p.evaluate(() => { const b = document.querySelector('#offlineRows432 .offline-choose435'); if (b && !b.checked) b.click(); });
    await p.waitForTimeout(1500);
    const out = await p.evaluate(() => { const save = document.getElementById('offlineSavedSave435'); const id = save && save.getAttribute('aria-describedby'); const why = id ? document.getElementById(id) : null;
      return { summary: (document.querySelector('#offlineSaved435 summary') || {}).textContent, disabled: save ? save.disabled : null,
        why: why ? (why.textContent || '').replace(/\s+/g, ' ').trim() : null, draft: (document.getElementById('offlineSessionCount435') || {}).textContent }; });
    await ctx.close();
    return out;
  };
  try {
    const full = await run(20);
    assert.ok(full.disabled === true, '(a) at twenty saved sessions the save chip is disabled: ' + JSON.stringify(full));
    assert.ok(/20 saved sessions/.test(full.why || '') && /remove one/i.test(full.why || ''),
      '(a) and it says why, naming the cap and what to do: ' + JSON.stringify(full));
    console.log('(a) PASS - ' + full.summary + ' | ' + full.why);
    const room = await run(19);
    assert.ok(room.disabled === false, '(b) with room left the chip is live again: ' + JSON.stringify(room));
    assert.ok(!room.why, '(b) and carries no cap sentence: ' + JSON.stringify(room));
    console.log('(b) PASS - ' + room.summary + ' | ' + room.draft);
  } finally { await browser.close(); await new Promise((r) => server.close(r)); fs.rmSync(tmp, { recursive: true, force: true }); }
})().catch((e) => { console.error('FAIL ' + String((e && e.message) || e).slice(0, 700)); process.exitCode = 1; });
