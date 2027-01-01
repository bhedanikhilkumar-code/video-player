// GUARD-BUDGET: 150 s - one export, one import and two reads on this box at 2026-12-27 07:4x.
// Round 14998 (lane queue): the import result counts chapters, not the videos they sit on.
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
    const boot = async () => { await p.goto(origin + '/?s=' + Date.now(), { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 }); await p.waitForTimeout(1400); };
    // three chapters over two videos: the file holds two sets, three chapters
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.evaluate(() => {
      localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [] }));
      localStorage.setItem('vp-chapters.v1', JSON.stringify({ dQw4w9WgXcQ: [{ t: 0, title: 'A' }, { t: 30, title: 'B' }], '9bZkp7q19f0': [{ t: 0, title: 'C' }] }));
    });
    await boot();
    const file = path.join(os.tmpdir(), 'vp-chapters-guard-' + process.pid + '.json');
    const got = await Promise.all([p.waitForEvent('download', { timeout: 25000 }).catch(() => null), p.evaluate(() => { const b = document.getElementById('libExport'); if (b) b.click(); })]);
    assert.ok(got[0], 'the backup chip wrote a file');
    await got[0].saveAs(file);
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); });
    await boot();
    await p.setInputFiles('#libImportFile', file);
    // Round 16692 (w4): the import asks before it restores. Round 15096 put a confirmation in front of #libImportFile, so
    // the change is read, the ask dialog (#vpAskMessage) goes up, and nothing is written until it is answered. This guard
    // stopped at the dialog and read an empty store as a broken import.
    // Round 16692 (w4): the import asks before it restores. Round 15096 put a confirmation in front of #libImportFile, so
    // the change is read, the ask dialog (#vpAskMessage) goes up, and nothing is written until it is answered. This guard
    // stopped at the dialog and read an empty store as a broken import. The dialog appears after the file is read, so it is
    // waited for rather than looked for once, and the button is the one beside the ask message.
    { let _answered = false;
      for (let i = 0; i < 40 && !_answered; i++) {
        _answered = await p.evaluate(() => {
          const box = document.getElementById('vpAskMessage');
          if (!box || box.offsetParent === null || !(box.textContent || '').trim()) return false;
          let scope = box.parentElement; while (scope && scope.querySelectorAll('button').length === 0) scope = scope.parentElement;
          const b = [...(scope || document).querySelectorAll('button')].find((x) => /^Import$/i.test((x.textContent || '').trim()));
          if (!b) return false; b.click(); return true;
        });
        if (!_answered) await p.waitForTimeout(250);
      }
      await p.waitForTimeout(800); }
    await p.waitForTimeout(3000);
    const said = await p.evaluate(() => { const m = document.getElementById('libBackupMsg'); return m ? (m.textContent || '').replace(/\s+/g, ' ').trim() : ''; });
    const stored = await p.evaluate(() => { const ch = JSON.parse(localStorage.getItem('vp-chapters.v1') || '{}'); return { videos: Object.keys(ch).length, chapters: Object.keys(ch).reduce((n, k) => n + ((ch[k] || []).length), 0) }; });
    assert.equal(stored.chapters, 3, 'the import landed three chapters: ' + JSON.stringify(stored));
    assert.equal(stored.videos, 2, 'on two videos: ' + JSON.stringify(stored));
    assert.match(said, /Chapters restored: 3/, 'and the result says three chapters, not the two videos they sit on: ' + said);
    fs.rmSync(file, { force: true });
    console.log('PASS the import result counts chapters: ' + JSON.stringify({ said, stored }));
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
