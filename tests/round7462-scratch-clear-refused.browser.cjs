// Run: node tests/round7462-scratch-clear-refused.browser.cjs
// Round 7462: the Scratch pad's Clear chip swallowed a refused write and toasted "Scratch pad cleared"
// while the note was still in storage and came back at the next open - its own typing handler has warned
// through the storage note since the pad was added. Clear now waits for the write: when it is refused the
// text stays in the box, nothing claims it was cleared, and the note speaks.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => { localStorage.setItem('vp-scratch.v1', JSON.stringify('ideas for later')); });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const seeded = await p.evaluate(() => (document.getElementById('scratchBox') || {}).value || '');
  assert.equal(seeded, 'ideas for later', 'the pad must load the saved note first, saw ' + JSON.stringify(seeded));
  // the stub has to be installed after the page loads, or the reload drops it
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-scratch.v1') throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
  });
  const out = await p.evaluate(async () => {
    const clr = document.getElementById('scratchClearBtn'), box = document.getElementById('scratchBox');
    if (!clr || !box) return { err: 'the scratch pad was not found' };
    clr.click();
    const seen = [];
    for (let i = 0; i < 30; i++) {
      const t = (document.getElementById('vpToast') || {}).textContent || '';
      if (t && seen.indexOf(t) < 0) seen.push(t);
      await new Promise(function (r) { setTimeout(r, 50); });
    }
    return { seen: seen, box: box.value, stored: localStorage.getItem('vp-scratch.v1') };
  });
  assert.ok(!out.err, out.err);
  assert.ok(!out.seen.some(function (t) { return /Scratch pad cleared/.test(t); }),
    'a refused write must not claim the pad was cleared; saw ' + JSON.stringify(out.seen.slice(0, 3)));
  assert.ok(out.seen.some(function (t) { return /storage is full or blocked/.test(t); }),
    'the storage note must appear: ' + JSON.stringify(out.seen));
  assert.equal(out.box, 'ideas for later', 'the box must keep the text the store still holds, saw ' + JSON.stringify(out.box));
  assert.ok(/ideas for later/.test(String(out.stored)), 'the stored note must be untouched, saw ' + JSON.stringify(out.stored));
  assert.deepEqual(errors, []);
  console.log('PASS a refused scratch pad clear is not claimed');
}).catch(e => { console.error(e); process.exitCode = 1; });
