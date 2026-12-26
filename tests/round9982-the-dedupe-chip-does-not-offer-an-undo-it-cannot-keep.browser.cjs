// Round 9982 (w18): "Remove duplicates" offered an Undo it could not keep. The queue's write merges one entry per id,
// so a duplicate put back on screen is dropped by the next save: measured, the row came back, the store kept two, and a
// reload lost it while the toast said "Queue restored". A queue can only hold one copy of each video, so removing a
// duplicate is final and the chip says what it did instead of promising a restore.
//
// This replaces round9981's guard, whose premise (that the undo could put the copy back) is what this round removes.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [], favs: [], later: [],
      queue: [{ id: 'aaaaaaaaaa1', title: 'A first' }, { id: 'aaaaaaaaaa1', title: 'A again' }, { id: 'bbbbbbbbbbb', title: 'B' }]
    }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);

  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1')).queue.length), 3, 'the queue starts with a duplicate');
  const deduped = await p.evaluate(() => {
    const b = document.querySelector('#dedupeQueueBtn');
    if (!b) return 'no chip';
    b.click();
    return 'clicked';
  });
  assert.equal(deduped, 'clicked', 'the queue card offers Remove duplicates: ' + deduped);
  await p.waitForTimeout(900);

  const store = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1')).queue.map((r) => r.id));
  assert.deepEqual(store, ['aaaaaaaaaa1', 'bbbbbbbbbbb'], 'the duplicate is gone from the store: ' + JSON.stringify(store));
  const toastText = await p.evaluate(() => (document.querySelector('#vpToast') || {}).textContent || '');
  assert.match(toastText, /duplicate removed/i, 'and the note says what it did: ' + JSON.stringify(toastText));
  const undoChips = await p.evaluate(() => document.querySelectorAll('.vp-undo').length);
  assert.equal(undoChips, 0, 'and it offers no Undo, because the queue cannot keep the copy it would put back');

  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(800);
  const after = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1')).queue.map((r) => r.id));
  assert.deepEqual(after, ['aaaaaaaaaa1', 'bbbbbbbbbbb'], 'the queue after a reload is what the note said: ' + JSON.stringify(after));
  console.log('PASS the dedupe chip says what it did and offers no undo it cannot keep (' + JSON.stringify(after) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });
