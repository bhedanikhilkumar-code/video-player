// GUARD-BUDGET: 120 s - two loads, one export, one import at 2026-12-28 02:1x.
// Round 15181 (lane queue): the confirmation dialog named the lists and left out the ratings, the voice and photo notes
// and the restore points that the same file then restored. Measured against what the import lands.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = (() => {
  const tries = [process.env.VP_PLAYWRIGHT, 'playwright', '/tmp/gatedeps/node_modules/playwright', '/tmp/vbr-fast/node_modules/playwright'].filter(Boolean);
  for (const t of tries) { try { return require(t); } catch (e) {} }
  throw new Error('playwright not found - set VP_PLAYWRIGHT to the playwright package this box has');
})();
const root = process.env.VP_ROOT || path.resolve(__dirname, '..');
const A = 'vid00000001';
(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const file = path.join(os.tmpdir(), 'vp-preview2-' + process.pid + '.json');
  try {
    const ctxA = await br.newContext({ acceptDownloads: true });
    const pA = await ctxA.newPage(); pA.setDefaultTimeout(40000);
    await pA.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    // hand-written shapes: a voice note is recorded and a photo note taken on a playing video, which this harness cannot load
    await pA.evaluate((A) => {
      localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [] }));
      localStorage.setItem('vp-notes.v1', JSON.stringify({ [A]: 'a typed note' }));
      localStorage.setItem('vp-rate.v1', JSON.stringify({ [A]: 5 }));
      localStorage.setItem('vp-vnotes.v1', JSON.stringify({ [A]: { d: 'memo' } }));
      localStorage.setItem('vp-vphotos.v1', JSON.stringify({ [A]: { d: 'data:image/png;base64,AAA' } }));
      localStorage.setItem('vp-restorepoints.v1', JSON.stringify([{ ts: Date.now(), d: { queue: [], favs: [], hist: [] } }]));
    }, A);
    await pA.goto(origin + '/?s=' + Date.now(), { waitUntil: 'domcontentloaded' });
    await pA.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await pA.waitForTimeout(1500);
    const got = await Promise.all([pA.waitForEvent('download', { timeout: 25000 }).catch(() => null), pA.evaluate(() => { const b = document.getElementById('libExport'); if (b) b.click(); })]);
    assert.ok(got[0], 'the backup chip wrote a file');
    await got[0].saveAs(file);
    await ctxA.close();
    const ctx = await br.newContext();
    const p = await ctx.newPage(); p.setDefaultTimeout(40000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [] })); });
    await p.goto(origin + '/?s=' + Date.now(), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1200);
    await p.setInputFiles('#libImportFile', file);
    await p.waitForTimeout(1500);
    const dialog = await p.evaluate(() => {
      const d = [...document.querySelectorAll('dialog,[role="dialog"],[id*="dialog"],[id*="Dialog"]')].filter((e) => !e.hidden && e.offsetParent !== null);
      return d.length ? { text: (d[0].textContent || '').replace(/\s+/g, ' ').trim() } : null;
    });
    assert.ok(dialog, 'the file asks for a confirmation before it changes anything');
    const clicked = await p.evaluate(() => {
      const d = [...document.querySelectorAll('dialog,[role="dialog"],[id*="dialog"],[id*="Dialog"]')].filter((e) => !e.hidden && e.offsetParent !== null);
      if (!d.length) return false;
      const btn = [...d[0].querySelectorAll('button')].find((x) => /^Import$/i.test((x.textContent || '').trim()));
      if (!btn) return false; btn.click(); return true;
    });
    assert.equal(clicked, true, 'and it can be confirmed');
    await p.waitForTimeout(2500);
    const landed = await p.evaluate(() => {
      const names = { 'vp-rate.v1': 'Ratings', 'vp-vnotes.v1': 'Voice notes', 'vp-vphotos.v1': 'Photo notes', 'vp-restorepoints.v1': 'Restore points' };
      const out = [];
      Object.keys(names).forEach((k) => { if (localStorage.getItem(k)) out.push(names[k]); });
      return out;
    });
    assert.equal(landed.length, 4, 'the import adds all four stores: ' + JSON.stringify(landed));
    const missing = landed.filter((name) => !new RegExp('(^|[^A-Za-z])' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' \\+').test(dialog.text));
    assert.deepEqual(missing, [], 'the dialog names every store the import adds, and it leaves out: ' + JSON.stringify(missing) + ' :: ' + dialog.text.slice(0, 220));
    console.log('PASS the import preview names the ratings, the notes and the points: ' + JSON.stringify({ dialog: dialog.text.slice(0, 200), landed }));
  } finally { fs.rmSync(file, { force: true }); await br.close(); srv.close(); }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
