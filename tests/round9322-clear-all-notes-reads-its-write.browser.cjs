// Round 9322: Clear all notes reads its own write.
//
// The chip deleted every note, saved without reading the result, and then said "All notes cleared". When the store
// refused that write the notes left the screen, stayed in the device store, and the next reload brought them back
// under a note that said they were cleared - the app claiming something it had not done. A refusal puts the notes
// back and says so; the Undo tells the shared flag as well, so its own claim cannot appear over a refused write.
//
// The refusal is injected at the storage boundary for the notes key. A store filled to the last byte cannot show this
// one at all: clearing notes writes a smaller object, and a smaller write always fits in a full store - the write that
// has to be refused here is the one that shrinks the record, which is exactly the write a full device accepts.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ fff00000001: 'first note', fff00000002: 'second note' }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);

  const denyKey = (key) => p.evaluate((k) => {
    if (!window.__origSet9322) window.__origSet9322 = Storage.prototype.setItem;
    window.__denyKey9322 = k;
    Storage.prototype.setItem = function (kk, vv) {
      if (window.__denyKey9322 && kk === window.__denyKey9322) throw new DOMException('quota', 'QuotaExceededError');
      return window.__origSet9322.call(this, kk, vv);
    };
  }, key);
  const notes = () => p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('vp-notes.v1') || '{}')).sort());
  const toast = () => p.evaluate(() => (document.getElementById('vpToast') || {}).textContent.replace(/\s+/g, ' ').replace(/Undo \(Alt\+Z\)$/, '').trim());
  const clearAll = async () => { await p.evaluate(() => document.getElementById('notesClearAllBtn').click()); await p.waitForTimeout(1000); };

  await denyKey('vp-notes.v1');
  await clearAll();
  assert.match(await toast(), /Could not save/, 'a refused clear says so: ' + await toast());
  assert.deepEqual(await notes(), ['fff00000001', 'fff00000002'], 'and the notes are still in the device store: ' + JSON.stringify(await notes()));

  // Room again: the same chip clears them, and the Undo brings them back.
  await denyKey(null);
  await clearAll();
  assert.equal(await toast(), 'All notes cleared (2)', 'a clear that landed is announced: ' + await toast());
  assert.deepEqual(await notes(), [], 'and the store is empty');
  await p.evaluate(() => { const u = document.querySelector('#vpToast .vp-undo'); if (u) u.click(); });
  await p.waitForTimeout(900);
  assert.deepEqual(await notes(), ['fff00000001', 'fff00000002'], 'Undo puts the notes back: ' + JSON.stringify(await notes()));

  assert.deepEqual(errors, []);
  console.log('PASS Clear all notes names a refused write and keeps the notes it still has');
}).catch(e => { console.error(e); process.exitCode = 1; });
