// Round 10115: the sections before the settings half - queue, favourites, Watch later, history, playlists, the recently
// removed list - still shared the outer try, so a throw in one of them lost the sections after it AND the write. Here the
// recently-removed merge is made to throw: on the base the queue ends up holding 0 of the 60 rows the file carried and the
// line accuses the file. With the section isolated the rows land, the cap clause is named, and the line says which part
// could not be read.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
  });
  await boot();
  await p.evaluate(() => { window.__capL = null; const o = URL.createObjectURL.bind(URL); URL.createObjectURL = function (b) { try { b.text().then(t => { window.__capL = t; }); } catch (e) {} return o(b); }; });
  await p.evaluate(() => document.getElementById('libExport').click());
  await p.waitForFunction(() => window.__capL !== null, null, { timeout: 20000 });
  const text = await p.evaluate(() => window.__capL);
  const j = JSON.parse(text);
  j.queue = Array.from({ length: 60 }, (_, i) => ({ id: 'q' + String(i).padStart(10, '0'), title: 'Queued row ' + (i + 1) }));
  j.bin = [{ id: 'bbbbbbbbbb1', title: 'Removed one' }];
  await p.evaluate(() => {
    window.vpConfirm = () => Promise.resolve(true);
    // the recently-removed merge, made to fail as a damaged store would
    window.__vpBinMerge = function () { throw new Error('list section failed'); };
  });
  await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(j), 'utf8') });
  await p.waitForTimeout(4000);
  const out = await p.evaluate(() => ({ line: (document.getElementById('libBackupMsg') || {}).textContent.trim(), q: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length }));
  console.log('LINE ' + JSON.stringify(out.line) + ' Q=' + out.q);
  assert.equal(out.q, 50, 'the queue takes the 50 it can hold: ' + out.q);
  assert.match(out.line, /Not added because the queue is full at 50: 10/, 'and names the ten it could not take: ' + out.line);
  assert.match(out.line, /lists in that file could not be read/i, 'and says which part failed: ' + out.line);
  assert.doesNotMatch(out.line, /something later in the file/, 'without blaming the whole file: ' + out.line);
  assert.deepEqual(errors, []);
  console.log('PASS a broken list section loses only itself');
}).catch(error => { console.error(error); process.exitCode = 1; });
