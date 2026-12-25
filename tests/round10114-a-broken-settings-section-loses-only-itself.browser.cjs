// Round 10114: the whole import is one try, so a throw anywhere in the settings section took the entire merge with it -
// the rows landed, but every clause after that point was lost (here the queue cap) and the line blamed the file with
// "Your lists were restored, but something later in the file could not be read." A section that fails should lose only
// itself: the lists and their cap clauses stay, and the line says which part could not be read.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
  });
  await boot();
  await p.evaluate(() => { window.__capS = null; const o = URL.createObjectURL.bind(URL); URL.createObjectURL = function (b) { try { b.text().then(t => { window.__capS = t; }); } catch (e) {} return o(b); }; });
  await p.evaluate(() => document.getElementById('libExport').click());
  await p.waitForFunction(() => window.__capS !== null, null, { timeout: 20000 });
  const text = await p.evaluate(() => window.__capS);
  const j = JSON.parse(text);
  j.settings = j.settings || {};
  j.settings['vmem'] = { aaaaaaaaaaa1: { pos: 5 } };
  j.queue = Array.from({ length: 60 }, (_, i) => ({ id: 'q' + String(i).padStart(10, '0'), title: 'Queued row ' + (i + 1) }));
  await p.evaluate(() => {
    window.vpConfirm = () => Promise.resolve(true);
    // the per-file memory reader the settings section calls: made to fail, as a damaged store would
    window.__vpVmKeyOk3312 = function () { throw new Error('settings section failed'); };
  });
  await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(j), 'utf8') });
  await p.waitForTimeout(4000);
  const out = await p.evaluate(() => ({ line: (document.getElementById('libBackupMsg') || {}).textContent.trim(), q: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length }));
  console.log('LINE ' + JSON.stringify(out.line) + ' Q=' + out.q);
  assert.equal(out.q, 50, 'the queue still takes the 50 it can hold: ' + out.q);
  assert.match(out.line, /Not added because the queue is full at 50: 10/, 'and the ten rows it could not take are still named: ' + out.line);
  assert.match(out.line, /settings could not be read/i, 'the line names the part that failed: ' + out.line);
  assert.doesNotMatch(out.line, /something later in the file/, 'and does not blame the whole file: ' + out.line);
  assert.deepEqual(errors, []);
  console.log('PASS a broken settings section loses only itself, and the line names it');
}).catch(error => { console.error(error); process.exitCode = 1; });
