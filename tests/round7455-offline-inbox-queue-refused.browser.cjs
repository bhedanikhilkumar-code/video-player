// Run: node tests/round7455-offline-inbox-queue-refused.browser.cjs
// Round 7455: the Saved-while-offline inbox's Queue chip called queueAdd() and toasted "Added to the
// queue." without looking at the library write, so on a full device the video was gone at the next
// open. queueAdd() reports the write now and that chip waits for it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-offline-links.v1', JSON.stringify([{ id: 'aaa00000001', title: 'one' }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  // the stub has to be installed after the page loads, or the reload drops it
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-library.v1') throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
  });
  const out = await p.evaluate(async () => {
    const btn = Array.from(document.querySelectorAll('button')).find(function (b) {
      return (b.textContent || '').trim() === 'Queue' && /ol470|offline/i.test((b.parentNode && b.parentNode.className) || '');
    }) || Array.from(document.querySelectorAll('.ol470-row button')).find(function (b) { return (b.textContent || '').trim() === 'Queue'; });
    if (!btn) return { err: 'the offline inbox Queue chip was not found' };
    btn.click();
    const seen = [];
    for (let i = 0; i < 30; i++) {
      const t = (document.getElementById('vpToast') || {}).textContent || '';
      if (t && seen.indexOf(t) < 0) seen.push(t);
      await new Promise(function (r) { setTimeout(r, 50); });
    }
    return { seen: seen };
  });
  assert.ok(!out.err, out.err);
  assert.ok(!out.seen.some(function (t) { return /Added to the queue\./.test(t); }),
    'a refused queue write must not claim the video was queued; saw ' + JSON.stringify(out.seen.slice(0, 3)));
  assert.ok(out.seen.some(function (t) { return /storage is full or blocked/.test(t); }),
    'the storage note must appear: ' + JSON.stringify(out.seen));
  assert.deepEqual(errors, []);
  console.log('PASS a refused offline-inbox queue write is not claimed');
}).catch(e => { console.error(e); process.exitCode = 1; });
