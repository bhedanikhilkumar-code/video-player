// Run: node tests/round7453-pick-bar-queue-refused.browser.cjs
// Round 7453: the five pick bars' "Added to the queue (n)" success branches spoke even when the
// queue write was refused, so a full device heard the videos were queued and found the queue
// unchanged at the next open. Each success branch now waits for the write; the failure branches
// are untouched, so "The queue is full at 50" still fires when it should.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], later: [], hist: [],
      favs: [{ id: 'aaa00000001', title: 'one' }]
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ favPick328: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  // the stub has to be installed after the page loads, or the reload drops it
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-library.v1') throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
  });
  const out = await p.evaluate(async () => {
    const all = document.getElementById('favPickAll328');
    const queue = document.getElementById('favPickQueue328');
    if (!all || !queue) return { err: 'the favourites pick bar was not found' };
    all.click();
    await new Promise(function (r) { setTimeout(r, 200); });
    queue.click();
    const seen = [];
    for (let i = 0; i < 30; i++) {
      const t = (document.getElementById('vpToast') || {}).textContent || '';
      if (t && seen.indexOf(t) < 0) seen.push(t);
      await new Promise(function (r) { setTimeout(r, 50); });
    }
    return { seen: seen };
  });
  assert.ok(!out.err, out.err);
  assert.ok(!out.seen.some(function (t) { return /Added to the queue \(/.test(t); }),
    'a refused queue write must not claim the videos were queued; saw ' + JSON.stringify(out.seen.slice(0, 3)));
  assert.ok(out.seen.some(function (t) { return /storage is full or blocked/.test(t); }),
    'the storage note must appear: ' + JSON.stringify(out.seen));
  assert.deepEqual(errors, []);
  console.log('PASS a refused pick-bar queue write is not claimed');
}).catch(e => { console.error(e); process.exitCode = 1; });
