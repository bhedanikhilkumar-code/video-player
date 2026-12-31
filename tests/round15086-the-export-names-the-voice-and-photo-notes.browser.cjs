// GUARD-BUDGET: 90 s - one export and one read of the card on this box at 2026-12-28 00:0x.
// Round 15086 (lane queue): the export card names the voice notes and photo notes it puts in the file.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = (() => {
  // Fleet line (1 Jan): ask THIS box for the browser library first, then VP_PLAYWRIGHT - never another lane's path (/tmp/vbr-fast,
  // /tmp/gatedeps), which does not exist on a rebuilt box and used to stop a landing with "guard could not run". A missing library is a
  // SKIP, not a red: exit 2 says "this box cannot run me", so the gate reads it as skipped instead of blaming the app.
  for (const t of ['playwright', process.env.VP_PLAYWRIGHT].filter(Boolean)) {
    try { return require(t); } catch (e) {}
  }
  console.error('SKIP: the browser library is not resolvable here - not found by its bare name or by VP_PLAYWRIGHT. Not a red.');
  process.exit(2);
})();
const root = process.env.VP_ROOT || path.resolve(__dirname, '..');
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
  try {
    const ctx = await br.newContext({ acceptDownloads: true });
    const p = await ctx.newPage({ viewport: { width: 1280, height: 1400 } }); p.setDefaultTimeout(40000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    // hand-written stores: a voice memo and a photo note are made by the recorder and the camera on a playing video
    await p.evaluate(() => {
      localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [] }));
      localStorage.setItem('vp-vnotes.v1', JSON.stringify({ dQw4w9WgXcQ: { d: 'a voice memo text' }, '9bZkp7q19f0': { d: 'second memo' } }));
      localStorage.setItem('vp-vphotos.v1', JSON.stringify({ dQw4w9WgXcQ: { d: 'data:image/png;base64,AAA' } }));
    });
    await p.goto(origin + '/?s=' + Date.now(), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1600);
    const file = path.join(os.tmpdir(), 'vp-notes-export-' + process.pid + '.json');
    const got = await Promise.all([p.waitForEvent('download', { timeout: 25000 }).catch(() => null), p.evaluate(() => { const b = document.getElementById('libExport'); if (b) b.click(); })]);
    assert.ok(got[0], 'the backup chip wrote a file');
    await got[0].saveAs(file);
    const said = await p.evaluate(() => { const m = document.getElementById('libBackupMsg'); return m ? (m.textContent || '').replace(/\s+/g, ' ').trim() : ''; });
    const inFile = (() => { try { const j = JSON.parse(fs.readFileSync(file, 'utf8')); const S = j.settings || {}; return { voice: Object.keys(S['vp-vnotes.v1'] || {}).length, photo: Object.keys(S['vp-vphotos.v1'] || {}).length }; } catch (e) { return { voice: -1, photo: -1 }; } })();
    assert.deepEqual(inFile, { voice: 2, photo: 1 }, 'the file carries two voice notes and one photo note: ' + JSON.stringify(inFile));
    assert.match(said, /Voice notes included: 2/, 'and the card names the voice notes: ' + said);
    assert.match(said, /Photo notes included: 1/, 'and the photo note: ' + said);
    fs.rmSync(file, { force: true });
    console.log('PASS the export card names the voice and photo notes: ' + JSON.stringify({ said, inFile }));
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
