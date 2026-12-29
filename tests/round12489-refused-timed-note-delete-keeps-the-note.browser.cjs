// Round 12489: a timed note the browser refused to delete said "Note deleted." and the row went away.
//
// Measured with vp-tnotes306.v1 refusing every write, one note seeded: the card said "Note deleted.", the list fell back to "No
// notes on this video yet.", and the store still held the note - so a note that is on the device looked gone and the next load
// brought it back under a sentence that said it had been deleted. The save path beside it reads tnSave() and rolls back (306);
// the delete did not. 12440 closed the same hole in the photo note and the voice note; this is the third card with it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'dQw4w9WgXcQ', title: 'fixture video' }], later: [], favs: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-tnotes306.v1', JSON.stringify({ dQw4w9WgXcQ: [{ t: 5, x: 'hello note', w: 1 }] }));
  });
  await boot();
  await p.waitForTimeout(1000);
  await require('./fake-saved-video.cjs')({ p, duration: 100 });
  await p.waitForTimeout(1200);
  const before = await p.evaluate(() => (document.getElementById('tnoteList306') || {}).textContent || '');
  assert.ok(before.indexOf('hello note') >= 0, 'the card shows the note it holds: ' + JSON.stringify(before));
  await p.evaluate(() => {
    window.__realSet = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-tnotes306.v1') throw new Error('QuotaExceededError'); return window.__realSet.call(this, k, v); };
  });
  const arm = await p.evaluate(() => { const b = Array.from(document.querySelectorAll('#tnoteList306 button')).find(x => x.textContent.trim() === '\u2715'); if (!b) return 'no button'; if (b.disabled) return 'disabled'; b.click(); return 'armed'; });
  assert.equal(arm, 'armed', 'the delete chip was there and armed: ' + JSON.stringify(arm));
  await p.waitForTimeout(400);
  const del = await p.evaluate(() => { const b = Array.from(document.querySelectorAll('#tnoteList306 button')).find(x => x.textContent.trim() === '\u2715'); if (!b) return 'no button'; b.click(); return 'clicked'; });
  assert.equal(del, 'clicked', 'the second tap deleted: ' + JSON.stringify(del));
  await p.waitForTimeout(1200);
  const store = await p.evaluate(() => localStorage.getItem('vp-tnotes306.v1') || '');
  const row = await p.evaluate(() => (document.getElementById('tnoteList306') || {}).textContent || '');
  const notes = [];
  { const t0 = Date.now(); while (Date.now() - t0 < 8000) { notes.push(await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '')); await p.waitForTimeout(250); } }
  const seen = Array.from(new Set(notes));
  assert.ok(store.indexOf('hello note') >= 0, 'the store still holds the note, so the delete really was refused: ' + JSON.stringify(store));
  assert.ok(row.indexOf('hello note') >= 0, 'the card still shows the note the device holds: ' + JSON.stringify(row));
  assert.ok(!seen.some(n => /Note deleted/.test(n)), 'no note claims the note was deleted: ' + JSON.stringify(seen));
  assert.ok(seen.some(n => /Could not save the note/.test(n)), 'the card says the note could not be saved: ' + JSON.stringify(seen));
  assert.deepEqual(errors, []);
  console.log('PASS a refused timed-note delete keeps the note');
}).catch(e => { console.error(e); process.exitCode = 1; });
