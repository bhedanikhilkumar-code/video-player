// Round 14532 (w5): the per-file speed memory remembered a speed nobody chose.
// The chip says each file keeps the speed you last set for it, but show() sets the element rate to the stored speed on
// the way in, the ratechange listener reads that as a choice, and every file you merely opened got an entry at the
// default 1x - which also fills the shelf-sized cap with speeds nobody picked and can push out the ones they did.
// Measured with the memory on: open a file, touch no speed control, and vp-lpspeeds.v1 already claims a saved 1x.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick, files, errors }) => {
  const state = () => p.evaluate(() => {
    let store = null;
    try { store = JSON.parse(localStorage.getItem('vp-lpspeeds.v1') || 'null'); } catch (e) { store = 'unreadable'; }
    const d = document.getElementById('lpVideo').dataset;
    return {
      key: d.fileName276 ? d.fileName276 + '|' + (d.fileSize5575 || '') + '|' + (d.fileModified7544 || '') : '',
      store: store,
      rate: document.getElementById('lpVideo').playbackRate,
      row: Array.from(document.querySelectorAll('#lpSpeeds .chip')).filter((c) => c.classList.contains('active')).map((c) => c.textContent.trim()),
    };
  });
  await pick([files[0]]);
  await p.waitForTimeout(500);
  const before = await state();
  assert.ok(before.key, 'a local file is open (' + JSON.stringify(before) + ')');
  await p.evaluate(() => document.getElementById('lpSpdMemBtn299').click());
  await p.waitForTimeout(400);
  const on = await p.evaluate(() => document.getElementById('lpSpdMemBtn299').getAttribute('aria-pressed'));
  assert.equal(on, 'true', 'the per-file speed memory is on');

  // B opens with the memory on and no speed control is touched: nothing was chosen for it, so nothing may be kept.
  await pick([files[1]]);
  await p.waitForTimeout(700);
  const b = await state();
  assert.ok(b.key && b.key !== before.key, 'the second file is open (' + JSON.stringify(b) + ')');
  assert.equal(b.store === null ? undefined : b.store[b.key], undefined,
    'opening a file keeps no speed for it - nobody chose one (' + JSON.stringify(b.store) + ')');

  // A speed that is chosen is still kept, and the row shows it.
  await p.locator('#lpSpeed15Btn').click();
  await p.waitForTimeout(400);
  const chosen = await state();
  assert.ok(chosen.store && Math.abs(chosen.store[chosen.key] - 1.5) < 0.001,
    'a speed that is chosen is kept for that file (' + JSON.stringify(chosen.store) + ')');
  assert.deepEqual(chosen.row, ['1.5x'], 'and the speed row shows it (' + JSON.stringify(chosen.row) + ')');

  // Back to the first file: it still has no memory of its own, so the chosen speed is carried, and the entry for the
  // file that was chosen for survives the trip.
  await pick([files[0]]);
  await p.waitForTimeout(800);
  const back = await state();
  assert.equal(back.store === null ? undefined : back.store[back.key], undefined,
    'the file whose speed was never chosen still has no entry (' + JSON.stringify(back.store) + ')');
  assert.ok(Math.abs(back.store[chosen.key] - 1.5) < 0.001,
    'and the speed chosen for the other file is still there (' + JSON.stringify(back.store) + ')');
  assert.ok(Math.abs(back.rate - 1.5) < 0.001, 'the file with no speed of its own opens at the saved 1.5x (' + JSON.stringify(back) + ')');
  assert.deepEqual(back.row, ['1.5x'], 'and the row says 1.5x (' + JSON.stringify(back.row) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS opening a file keeps no speed for it, a chosen speed is kept, and the row follows both');
});
