// GUARD-BUDGET: 90 s
// Round 16489 (w9-notes): the note-to-moments press says what it skipped.
//
// Measured on the tree at 16452 (re-measured on 16487): a note with four timed lines - 0:05 already a moment, 0:09 twice, 5:00 past
// the end of a 100 s video - pressed through "Times to moments" answered only "Moments added from the note: 1",
// so the two lines it left behind (one already a moment, one past the end) were never named. Rounds 12831 and
// 12855 settled the rule on the paste path: a line that is skipped is named with the reason.
const assert = require('node:assert/strict');
const ID = 'dQw4w9WgXcQ';
const NOTE = '[0:05] first\n[0:09] second\n[5:00] late one\n[0:09] same time again\n';

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(({ ID, NOTE }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: ID, title: 'fixture' }], favs: [], later: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ [ID]: NOTE }));
    localStorage.setItem('vp-marks.v1', JSON.stringify({ [ID]: [{ t: 5, name: 'first' }] }));
  }, { ID, NOTE });
  await boot();
  await require('./fake-saved-video.cjs')({ p, duration: 100 });
  await p.waitForTimeout(900);
  await p.evaluate(() => { const r = document.querySelector('#queueList .lib-open'); if (r) r.click(); });
  await p.waitForTimeout(1500);

  const toast = () => p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  await p.evaluate(() => { const b = document.getElementById('noteToMarksBtn'); if (b) b.click(); });
  await p.waitForTimeout(1500);
  const said = await toast();
  const marks = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-marks.v1') || '{}'); } catch (e) { return 'THREW'; } });

  assert.ok(marks && marks[ID] && marks[ID].length === 2, 'the premise: one moment was added, got: ' + JSON.stringify(marks).slice(0, 140));
  assert.match(said, /Moments added from the note: 1/, 'the press counts what it added, got: ' + JSON.stringify(said));
  assert.match(said, /skipped/i, 'and says that some lines were skipped, got: ' + JSON.stringify(said));
  assert.match(said, /past the end/i, 'naming the line the video never reaches, got: ' + JSON.stringify(said));
  assert.deepEqual(errors, []);
  console.log('PASS: the note-to-moments press says what it added and what it skipped');
}).catch((e) => { console.error('FAIL: ' + String((e && e.message) || e)); process.exitCode = 1; });
