// Round 8851: every undo path that writes the library prints a note like "History restored" or "Queue restored" after
// its callback has run, and each of those callbacks ends in saveLib(), which has reported a refused write since round
// 7424 - but the note was printed either way, so on a full device the list showed the restore and the next open showed
// it undone. The property this test holds: an undo whose write was refused never prints a restore claim. saveLib() now records the refusal and toastUndo reads it, so one rule covers every undo path, including
// ones added later. This test drives the history clear and its undo twice: once with the library write refused (the
// note must say the save did not land) and once with it allowed (the note must still say the restore happened).
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = () => p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ favs: [], later: [], queue: [], playlists: {}, hist: [{ id: 'aaaaaaaaaaa', title: 'one', ts: Date.now() }, { id: 'bbbbbbbbbbb', title: 'two', ts: Date.now() - 1000 }] }));
  });
  const clearThenUndo = async (refuse) => {
    // the seeded rows have to be on screen before the clear means anything: without this the click can land on a card
    // that has not been painted yet, and the test would be measuring its own timing
    await p.waitForFunction(() => document.querySelectorAll('#histList > *').length >= 2, null, { timeout: 8000 });
    await p.evaluate(() => { document.getElementById('clearHistBtn').click(); });
    await p.waitForTimeout(250);
    // the refusal belongs to the UNDO, not to the clear: the clear has to land or there is nothing to undo
    if (refuse) {
      await p.evaluate(() => {
        const orig = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, v) { if (k === 'vp-library.v1') throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
      });
    }
    const cleared = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
    await p.evaluate(() => { const u = document.querySelector('#vpToast .vp-undo'); if (u) u.click(); });
    await p.waitForTimeout(300);
    const after = await p.evaluate(() => {
      let hist = [];
      try { hist = (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist) || []; } catch (e) { hist = []; }
      return { note: (document.getElementById('vpToast') || {}).textContent || '', hist: hist.map((x) => x && x.id) };
    });
    return { cleared: cleared, note: after.note, hist: after.hist };
  };

  // 1. the undo cannot be written: the note must not claim the restore
  await boot();
  await seed();
  await boot();
  const refused = await clearThenUndo(true);
  assert.match(refused.cleared, /History cleared/, 'the clear itself happened and said so: ' + JSON.stringify(refused));
  assert.ok(refused.hist.length === 0, 'the restore really was refused, so history is still empty on the device: ' + JSON.stringify(refused));
  assert.doesNotMatch(refused.note, /History restored/, 'the note does not claim the restore landed: ' + JSON.stringify(refused));
  assert.match(refused.note, /Could not save/, 'and it says the save did not land: ' + JSON.stringify(refused));

  // 2. the undo is written: the note still says the restore happened
  await boot();
  await seed();
  await boot();
  const ok = await clearThenUndo(false);
  assert.match(ok.note, /History restored/, 'with the write allowed the note still reports the restore: ' + JSON.stringify(ok));
  assert.equal(ok.hist.length, 2, 'and both rows are back on the device: ' + JSON.stringify(ok));

  assert.deepEqual(errors, []);
  console.log('PASS an undo that could not be written says so, and one that could still says the restore happened');
}).catch(e => { console.error(e); process.exitCode = 1; });
