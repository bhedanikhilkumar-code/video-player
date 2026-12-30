/* Round 11241 (w2): the missing fold chip explains the search, not just the count.

   The Watch later fold chip is only drawn when the list holds more than 30 videos AND no search is on. The app has a
   why-missing helper that answers "why is this chip not here?", and for this chip it says only "This chip appears when
   Watch later holds more than 30 videos - it folds the long list." With a search typed and 31 videos saved, that answer
   is false: the list does hold more than 30, and the chip is missing because of the search.

   This guard seeds 31 videos, types a search, and reads the helper's answer.
*/
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const items = [];
  for (let i = 0; i < 31; i++) items.push({ id: ('foldtest' + i + 'xxxxxxxxxx').slice(0, 11), title: 'Row ' + i });
  await p.evaluate((items) => {
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    lib.later = items; lib.queue = lib.queue || []; lib.favs = lib.favs || []; lib.hist = lib.hist || [];
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, items);
  await boot();
  const seeded = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').later || []).length);
  assert.equal(seeded, 31, 'the shelf holds 31 videos');
  const chip = await p.evaluate(() => !!document.getElementById('laterFoldBtn324'));
  assert.equal(chip, true, 'the fold chip is drawn with 31 videos and no search');
  await p.locator('#libSearch').fill('row');
  await p.waitForTimeout(400);
  const gone = await p.evaluate(() => !document.getElementById('laterFoldBtn324'));
  assert.equal(gone, true, 'and a search takes it away');
  const why = await p.evaluate(() => window.__vpWhyMissing9467('#laterFoldBtn324'));
  assert.match(why, /search/i, 'the explanation names the search that is hiding it: ' + why);
  console.log('PASS with a search on, the missing fold chip is explained by the search: "' + why + '"');
});
