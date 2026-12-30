// Run: node tests/round7664-three-lines-one-file-same-counts.browser.cjs
// Round 7664: three lines describe one backup - the export summary, Check backup on that same file, and the
// restore line (with the ledger behind it). Round 7663 showed two of them disagreeing for the same file, so this
// reads all three in one run and asserts they count the same things.
const { chromium } = require('playwright');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const A = 'aaaaaaaaaaa', B = 'bbbbbbbbbbb', C = 'ccccccccccc';
const SEED = {
  'vp-library.v1': {
    queue: [{ id: A, title: 'q1' }, { id: B, title: 'q2' }],
    favs: [{ id: C, title: 'f1' }],
    later: [{ id: A, title: 'l1', ts: 1700000000000 }],
    hist: [{ id: A, title: 'h1', ts: 1700000000000, pos: 30 }, { id: B, title: 'h2', ts: 1700000001000 }, { id: C, title: 'h3', ts: 1700000002000 }]
  },
  'vp-playlists.v1': [{ name: 'Mix', items: [{ id: A, title: 'q1' }] }],
  'vp-notes.v1': { [A]: 'note on a', [B]: 'note on b' },
  'vp-marks.v1': { [A]: [{ t: 5, name: 'one' }, { t: 9, name: 'two' }, { t: 12, name: 'three' }], [B]: [{ t: 3, name: 'four' }] },
  'vp-practice-loops.v1': { [A]: [{ name: 'l1', a: 1, b: 4 }, { name: 'l2', a: 6, b: 9 }], [B]: [{ name: 'l3', a: 2, b: 3 }] }
};
(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  await new Promise(res => srv.listen(0, res));
  const origin = 'http://localhost:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const errors = [];
  try {
    const ctx = await browser.newContext({ serviceWorkers: 'block', acceptDownloads: true });
    await ctx.route('**/*', r => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    const p = await ctx.newPage();
    p.on('pageerror', e => errors.push(e.message));
    const boot = async q => { await p.goto(origin + '/?cb=' + q, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__vpMainOk325); };
    const msg = () => p.evaluate(() => (document.getElementById('libBackupMsg') || {}).textContent || '');
    await boot('t1');
    await p.evaluate(seed => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      Object.keys(seed).forEach(k => localStorage.setItem(k, JSON.stringify(seed[k])));
    }, SEED);
    await boot('t2');
    if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed')).catch(() => false)) await p.locator('#library .sec-toggle').click();
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.locator('#libExport').click()]);
    const file = await dl.path();
    const bk = JSON.parse(fs.readFileSync(file, 'utf8'));
    const exportLine = await msg();
    // Check backup on the very file the export wrote
    await p.setInputFiles('#libCheckFile', file);
    await p.waitForTimeout(1200);
    const checkLine = await msg();
    // Import that same file into a clean profile and read the restore line plus the ledger behind it
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    });
    await boot('t3');
    // keep every version of the result line: the import reloads the page once settings land
    await p.evaluate(() => {
      sessionStorage.removeItem('imp7664');
      setInterval(() => { const e = document.getElementById('libBackupMsg'); if (e && e.textContent) { try { sessionStorage.setItem('imp7664', e.textContent); } catch (x) {} } }, 100);
    });
    await p.setInputFiles('#libImportFile', file);
    await p.waitForTimeout(900);
    for (let i = 0; i < 20; i++) {
      let hit = false;
      try { hit = await p.evaluate(() => {
        const bg = document.getElementById('vpAskBg'); if (!bg) return false;
        const btns = Array.prototype.slice.call(bg.querySelectorAll('button'));
        const ok = btns.filter(b => (b.textContent || '').trim() === 'Import')[0] || btns[btns.length - 1];
        if (ok) { ok.click(); return true; } return false;
      }); } catch (e) { break; }
      if (hit) break;
      await p.waitForTimeout(150);
    }
    await p.waitForTimeout(2500);
    const restoreLine = await p.evaluate(() => sessionStorage.getItem('imp7664') || '');
    const ledger = await p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null') || {}).text || ''; } catch (e) { return ''; } });
    // what the file itself holds
    const inFile = { queue: bk.queue.length, favourites: bk.favourites.length, playlists: bk.playlists.length, history: bk.history.length,
      notes: Object.keys(bk.notes || {}).length, moments: Object.values(bk.moments || {}).reduce((n, a) => n + a.length, 0),
      loops: Object.values(bk.practiceLoops || {}).reduce((n, a) => n + a.length, 0) };
    assert.deepEqual(inFile, { queue: 2, favourites: 1, playlists: 1, history: 3, notes: 2, moments: 4, loops: 3 }, 'the file the export wrote holds what was seeded: ' + JSON.stringify(inFile));
    const rows = [
      ['queue', 2, exportLine, /\(2 queued/, checkLine, /Queue 2\b/, restoreLine, /Imported 2 queued/],
      ['favourites', 1, exportLine, /1 favourite\b/, checkLine, /Favourites 1\b/, restoreLine, /1 favourite\b/],
      ['playlists', 1, exportLine, /1 playlist\b/, checkLine, /Playlists 1\b/, restoreLine, /1 playlist\b/],
      ['history', 3, exportLine, /History included: 3\b/, checkLine, /History 3\b/, restoreLine, /History restored: 3\./],
      ['notes', 2, exportLine, /Notes included: 2\b/, checkLine, /Notes 2\b/, restoreLine, /Notes restored: 2\./],
      ['moments', 4, exportLine, /Moments included: 4\b/, checkLine, /Moments 4\b/, restoreLine, /Moments restored: 4\./]
    ];
    for (const [name, n, el1, re1, el2, re2, el3, re3] of rows) {
      assert.match(el1, re1, 'export summary counts ' + n + ' ' + name + ': ' + JSON.stringify(el1.slice(0, 240)));
      assert.match(el2, re2, 'Check backup counts the same ' + n + ' ' + name + ': ' + JSON.stringify(el2.slice(0, 240)));
      assert.match(el3, re3, 'the restore line counts the same ' + n + ' ' + name + ': ' + JSON.stringify(el3.slice(0, 240)));
    }
    assert.match(exportLine, /Practice loops included: 3\b/, 'export summary counts 3 loops: ' + JSON.stringify(exportLine.slice(0, 240)));
    assert.match(checkLine, /Practice loops 3\b/, 'Check backup counts the same 3 loops: ' + JSON.stringify(checkLine.slice(0, 240)));
    assert.match(ledger, /Practice loops restored: 3\./, 'the restore counts the same 3 loops: ' + JSON.stringify(ledger.slice(0, 240)));
    assert.deepEqual(errors, []);
    console.log('PASS export, Check backup and the restore line count one file the same way');
  } finally { await browser.close(); await new Promise(r => srv.close(r)); }
})().catch(e => { console.error(e); process.exitCode = 1; });
