// Run: node tests/round7448-restore-points-refused-write.browser.cjs
// Round 7448: two defects in the Restore points card. store() ended a refused write by removing
// the whole key, so one refused delete wiped every saved point; and it returned false for a
// deliberate empty list, so deleting the last point read as a failure. The card's Delete chip and
// both import paths also ignored the result and claimed success. Now an empty list is a real
// delete, a refused write leaves the stored points untouched, and the card says so.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const pts = [
    { ts: 1700000000000, kind: 'manual', d: { queue: [{ id: 'aaa00000001', title: 'one' }], favs: [], later: [], playlists: [] } },
    { ts: 1700000001000, kind: 'manual', d: { queue: [{ id: 'aaa00000002', title: 'two' }], favs: [], later: [], playlists: [] } }
  ];
  await p.evaluate((pts) => {
    localStorage.setItem('vp-restorepoints.v1', JSON.stringify(pts));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  }, pts);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  // the stub has to be installed after the page loads, or the reload drops it
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    window.__origSet7448 = orig;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-restorepoints.v1') throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
  });
  const refused = await p.evaluate(async () => {
    const rows = document.getElementById('rpRows');
    if (!rows) return { err: 'the restore points card was not found' };
    const del = Array.from(rows.querySelectorAll('button')).find(function (b) { return (b.textContent || '').trim() === 'Delete'; });
    if (!del) return { err: 'the Delete chip was not found' };
    del.click();
    await new Promise(function (r) { setTimeout(r, 300); });
    return {
      msg: (document.getElementById('rpMsg') || {}).textContent || '',
      stored: (JSON.parse(localStorage.getItem('vp-restorepoints.v1') || '[]') || []).length
    };
  });
  assert.ok(!refused.err, refused.err);
  assert.doesNotMatch(refused.msg, /Restore point deleted/, 'a refused write must not say the point was deleted: ' + refused.msg);
  assert.match(refused.msg, /Could not save: browser storage is full or blocked/, 'the card must say the write was refused: ' + refused.msg);
  assert.equal(refused.stored, 2, 'a refused write must leave every stored point in place, saw ' + refused.stored);

  // with writes allowed again, deleting the points works, and emptying the list reads as done
  const emptied = await p.evaluate(async () => {
    Storage.prototype.setItem = window.__origSet7448;
    const msgs = [];
    for (let round = 0; round < 2; round++) {
      const rows = document.getElementById('rpRows');
      const del = Array.from(rows.querySelectorAll('button')).find(function (b) { return (b.textContent || '').trim() === 'Delete'; });
      if (!del) break;
      del.click();
      await new Promise(function (r) { setTimeout(r, 250); });
      msgs.push((document.getElementById('rpMsg') || {}).textContent || '');
    }
    return { msgs: msgs, stored: (JSON.parse(localStorage.getItem('vp-restorepoints.v1') || '[]') || []).length };
  });
  assert.deepEqual(emptied.msgs, ['Restore point deleted.', 'Restore point deleted.'],
    'deleting points, including the last one, must read as deleted: ' + JSON.stringify(emptied.msgs));
  assert.equal(emptied.stored, 0, 'both points are gone, saw ' + emptied.stored);
  assert.deepEqual(errors, []);
  console.log('PASS a refused restore-point write is reported and leaves the stored points alone');
}).catch(e => { console.error(e); process.exitCode = 1; });
