// Round 7427: saving a moment claimed success even when the device refused the write.
// marksSave() has returned false on a failed write since round 261 (and shows the storage
// note), but all three callers fired "Moment saved" regardless - the mini-player bookmark
// chip, the player's Add moment chip and Auto-save moments. On a full device the toast said
// the moment was kept a moment before the storage note said it was not, and the dot was gone
// at the next open.
const assert = require('node:assert/strict');
require('/downloads/vp/tests/round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-marks.v1') throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
  });
  // a YouTube link sets the current video id (the moment key); the frame itself cannot load here
  await p.evaluate(() => { document.getElementById('lpLinkIn303').value = 'https://www.youtube.com/watch?v=abcdefghijk'; document.getElementById('lpLinkGo303').click(); });
  await p.waitForTimeout(1200);
  await p.evaluate(() => document.getElementById('miniMark320').click());
  let hit = '', seen = [];
  for (let i = 0; i < 26; i++) {
    const t = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
    if (t && seen.indexOf(t) < 0) seen.push(t);
    if (/Moment saved/.test(t)) hit = t;
    await p.waitForTimeout(50);
  }
  assert.equal(hit, '', 'a refused moment write must not toast "Moment saved"; saw ' + JSON.stringify(hit) + ' in ' + JSON.stringify(seen.slice(0, 3)));
  assert.ok(seen.some(t => /storage is full or blocked/.test(t)), 'the storage-full note must appear: ' + JSON.stringify(seen));
  assert.deepEqual(errors, []);
  console.log('PASS a refused moment save does not toast Moment saved');
});
