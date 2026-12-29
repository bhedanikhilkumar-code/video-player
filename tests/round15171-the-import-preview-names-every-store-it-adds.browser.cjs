// GUARD-BUDGET: 120 s - two loads, one export, one import at 2026-12-28 01:5x.
// Round 15171 (lane queue): the dialog that asks for the confirmation named notes and lyrics and then restored six more
// stores without a word. Measured against what the import actually adds, not against the dialog's own list.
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
const V = 'vid00000001';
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
  const file = path.join(os.tmpdir(), 'vp-preview-' + process.pid + '.json');
  try {
    // device A: one row in each store the import restores (hand-written shapes; a note, a moment, a lyric and a
    // timestamped note are written while a video plays, which this harness cannot load)
    const ctxA = await br.newContext({ acceptDownloads: true });
    const pA = await ctxA.newPage(); pA.setDefaultTimeout(40000);
    await pA.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await pA.evaluate((V) => {
      localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [] }));
      const S = {
        'vp-notes.v1': { [V]: 'a typed note' }, 'vp-marks.v1': { [V]: [{ t: 10, n: 'moment one' }] },
        'vp-lyrics.v1': { [V]: 'a lyric line' }, 'vp-tnotes306.v1': { [V]: [{ t: 5, x: 'timed note' }] },
        'vp-chapters.v1': { [V]: [{ t: 10, l: 'one' }] }, 'vp-tags.v1': { [V]: ['alpha'] },
        'vp-saved-searches.v1': ['cats'], 'vp-scratch.v1': 'a scratch line'
      };
      Object.keys(S).forEach((k) => localStorage.setItem(k, JSON.stringify(S[k])));
    }, V);
    await pA.goto(origin + '/?s=' + Date.now(), { waitUntil: 'domcontentloaded' });
    await pA.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await pA.waitForTimeout(1500);
    const got = await Promise.all([pA.waitForEvent('download', { timeout: 25000 }).catch(() => null), pA.evaluate(() => { const b = document.getElementById('libExport'); if (b) b.click(); })]);
    assert.ok(got[0], 'the backup chip wrote a file');
    await got[0].saveAs(file);
    await ctxA.close();
    // device B: empty, then the same file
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
      const names = { 'vp-notes.v1': 'Notes', 'vp-marks.v1': 'Moments', 'vp-lyrics.v1': 'Lyrics', 'vp-tnotes306.v1': 'Timestamped notes', 'vp-chapters.v1': 'Chapters', 'vp-tags.v1': 'Video tags', 'vp-saved-searches.v1': 'Saved searches', 'vp-scratch.v1': 'Scratch pad' };
      const out = [];
      Object.keys(names).forEach((k) => { if (localStorage.getItem(k)) out.push(names[k]); });
      return out;
    });
    assert.equal(landed.length, 8, 'the import adds all eight stores: ' + JSON.stringify(landed));
    const missing = landed.filter((name) => !new RegExp('(^|[^A-Za-z])' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' \\+').test(dialog.text));
    assert.deepEqual(missing, [], 'the dialog names every store the import adds, and it leaves out: ' + JSON.stringify(missing) + ' :: ' + dialog.text.slice(0, 200));
    console.log('PASS the import preview names every store it adds: ' + JSON.stringify({ dialog: dialog.text.slice(0, 160), landed }));
  } finally { fs.rmSync(file, { force: true }); await br.close(); srv.close(); }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
