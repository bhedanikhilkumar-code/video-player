// Undo restored the list order but left the sort button's next-click direction where the sort
// put it, so after sort, sort, Undo the next tap sorted into the order already on screen - a
// click whose only visible result was nothing. Undo now puts the direction back too.
// Round 5585.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, secs) => ({ id, title: t, ts: now - 60000, dur: secs });
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], queue: [], favs: [],
      later: [mk('lllllllll01', 'Ll short', 60), mk('lllllllll02', 'Ll long', 900)] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => { const sec = document.getElementById('library'); if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(500);

  const state = () => p.evaluate(() => ({
    order: [...document.querySelectorAll('#laterList > li')].filter(li => !li.querySelector('.lib-empty')).map(li => li.querySelector('.lib-open').textContent.trim().slice(0, 8)),
    label: document.getElementById('laterSortLenBtn').textContent.trim()
  }));
  const click = async (sel) => { await p.evaluate((s) => document.querySelector(s).click(), sel); await p.waitForTimeout(500); };

  const start = await state();
  assert.deepEqual(start.order, ['Ll short', 'Ll longA'], 'the list starts shortest first (' + JSON.stringify(start) + ')');

  await click('#laterSortLenBtn');
  assert.deepEqual((await state()).order, ['Ll short', 'Ll longA'], 'the first tap sorts shortest first');

  await click('#laterSortLenBtn');
  const flipped = await state();
  assert.deepEqual(flipped.order, ['Ll longA', 'Ll short'], 'the second tap puts the longest first (' + JSON.stringify(flipped) + ')');

  await click('.vp-undo');
  const undone = await state();
  assert.deepEqual(undone.order, ['Ll short', 'Ll longA'], 'Undo puts the order back (' + JSON.stringify(undone) + ')');
  // Round 5645: the chip names the order on screen now (not the next direction), so after Undo it
  // reads shortest first again - the property this test guards is the next tap below.
  assert.equal(undone.label, 'Sort: shortest first', 'and the button names the order Undo put back');

  await click('#laterSortLenBtn');
  const after = await state();
  assert.deepEqual(after.order, ['Ll longA', 'Ll short'], 'the next tap really changes the order (' + JSON.stringify(after) + ')');
  assert.notDeepEqual(after.order, undone.order, 'a click after Undo is never a no-op');

  assert.deepEqual(errors, []);
  console.log('PASS Undo puts the sort button back to match the order on screen');
});
