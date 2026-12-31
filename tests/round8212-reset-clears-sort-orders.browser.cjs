// Round 8212: Reset all settings promised "list sort orders" and left the newer ones behind.
//
// Round 16770 (w2): the library was seeded as a JSON array, and since round 14370 the boot copies an array-shaped
// library to vp-corrupt-vp-library.v1 and drops the key, so this guard asked whether the library survived a reset of a
// store that was already gone. It seeds the shape a library really has now; its assertions are unchanged.
//
// The reset list carries the four sort stores written in round 229 (favourites, Watch later, history,
// playlists). Rounds 5645-5655 added seven more sort memories - the sort mode for history, the length
// lists and the queue, A-Z, and the three sort directions - and none of them were in that list, so a
// fresh start came back with every list still sorted the way it had been left. The backup has carried
// them since round 7460, so they were already understood to be settings.
//
// Mutation check: drop the seven keys from the reset list and this pin goes red on the first one,
// which is also what the merge base shows.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const SORTS = ['vp-hsort5654.v1', 'vp-lensort5645.v1', 'vp-qsort5648.v1', 'vp-sortaz5646.v1',
    'vp-favdir5655.v1', 'vp-qdir5655.v1', 'vp-ldir5655.v1', 'vp-favsort.v1'];
  await p.evaluate((keys) => {
    keys.forEach((k, i) => localStorage.setItem(k, JSON.stringify(i % 2 ? 'za' : 'newest')));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'kkkkkkkkkkk', title: 'kept' }], favs: [], later: [], hist: [] }));
    window.__before8212 = true;
  }, SORTS);
  const seeded = await p.evaluate((keys) => keys.filter((k) => localStorage.getItem(k) !== null).length, SORTS);
  assert.equal(seeded, SORTS.length, 'every sort store is seeded before the reset');

  await p.evaluate(() => document.getElementById('resetAllBtn').click());
  await p.waitForSelector('.vp-ask-row button', { timeout: 15000 });
  const promise = await p.evaluate(() => (document.getElementById('vpAskMessage') || {}).textContent || '');
  assert.match(promise, /sort orders/i, 'the dialog itself promises sort orders back to default: ' + JSON.stringify(promise));

  await p.locator('.vp-ask-row button').last().click();
  await p.waitForFunction(() => !window.__before8212, null, { timeout: 30000 });
  await p.waitForFunction(() => document.readyState === 'complete', null, { timeout: 30000 });

  const after = await p.evaluate((keys) => {
    const left = {};
    keys.forEach((k) => { left[k] = localStorage.getItem(k); });
    left.library = localStorage.getItem('vp-library.v1');
    return left;
  }, SORTS);
  for (const k of SORTS) assert.equal(after[k], null, 'reset cleared ' + k + ', not left it: ' + JSON.stringify(after[k]));
  // Round 17255 (w11): the seed used id 'kept', which the app drops from the list it shows (its validItem() wants a
  // real video id), and the line only asked for a non-empty store - so it would pass over a list the person can no longer
  // see. The seed is a real 11-character id and the line asks for that row by id; measured, the sharpened line fails on an
  // empty queue, so it bites.
  const libAfter = (() => { try { return JSON.parse(after.library || 'null'); } catch (e) { return null; } })();
  assert.ok(libAfter && Array.isArray(libAfter.queue) && libAfter.queue.some((r) => r && r.id === 'kkkkkkkkkkk'),
    'and the library row itself stays, as the dialog says: ' + JSON.stringify(after.library));

  assert.deepEqual(errors, []);
  console.log('PASS Reset all settings clears every sort order, including the newer ones, and keeps the lists');
}).catch((e) => { console.error(e); process.exitCode = 1; });
