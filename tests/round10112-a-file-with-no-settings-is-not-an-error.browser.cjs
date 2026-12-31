// Round 10112 (found by w11): the backup import reads `s` as null when the file carries no settings object, and the
// media-shelf block dereferences it - so a hand-made, older or trimmed backup that parses fine throws mid-merge. The
// rows still land, but every clause after that point is lost (the queue cap, the Watch later cap, the notes count, the
// "more kinds" line) and 10110's sentence then blames the file: "Your lists were restored, but something later in the
// file could not be read." about a file that reads end to end. Measured with a queue-only file of 60 rows: 50 stored,
// 10 dropped and unnamed, and the line accusing the file.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
  });
  await boot();
  await p.evaluate(() => { window.__cap10112 = null; const o = URL.createObjectURL.bind(URL); URL.createObjectURL = function (b) { try { b.text().then(t => { window.__cap10112 = t; }); } catch (e) {} return o(b); }; });
  await p.evaluate(() => document.getElementById('libExport').click());
  await p.waitForFunction(() => window.__cap10112 !== null, null, { timeout: 20000 });
  const text = await p.evaluate(() => window.__cap10112);
  const j = JSON.parse(text);
  // a backup from an older build: rows only, no settings block
  delete j.settings;
  j.queue = Array.from({ length: 60 }, (_, i) => ({ id: 'q' + String(i).padStart(10, '0'), title: 'Queued row ' + (i + 1) }));
  await p.evaluate(() => { window.vpConfirm = () => Promise.resolve(true); });
  await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(j), 'utf8') });
  await p.waitForTimeout(4000);
  const out = await p.evaluate(() => ({ line: (document.getElementById('libBackupMsg') || {}).textContent.trim(), q: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length }));
  assert.equal(out.q, 50, 'the queue takes the 50 it can hold: ' + out.q);
  assert.doesNotMatch(out.line, /could not be read|something later in the file/, 'a file with no settings object is not a file that failed to read: ' + out.line);
  assert.match(out.line, /Not added because the queue is full at 50: 10/, 'and the ten rows it could not take are named: ' + out.line);
  assert.deepEqual(errors, []);
  console.log('PASS a file with no settings object is read to the end, and its dropped rows are named');
}).catch(error => { console.error(error); process.exitCode = 1; });
