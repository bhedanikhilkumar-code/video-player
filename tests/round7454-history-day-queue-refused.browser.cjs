// Run: node tests/round7454-history-day-queue-refused.browser.cjs
// Round 7454: the history day heading's "Queue this day" chip added that day's videos and then
// reported the count even when the queue write was refused, so a full device heard them queued and
// found the queue unchanged at the next open. It now stays quiet when the write is refused.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const today = new Date().toISOString().slice(0, 10);
  await p.evaluate((today) => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], favs: [], later: [],
      hist: [{ id: 'aaa00000001', title: 'one', ts: Date.now() }, { id: 'aaa00000002', title: 'two', ts: Date.now() }]
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ histDay478: true }));
  }, today);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  // the stub has to be installed after the page loads, or the reload drops it
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-library.v1') throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
  });
  const out = await p.evaluate(async () => {
    const chip = Array.from(document.querySelectorAll('button')).find(function (b) { return /Queue this day/.test(b.textContent || ''); });
    if (!chip) return { err: 'the Queue this day chip was not found' };
    chip.click();
    const seen = [];
    for (let i = 0; i < 30; i++) {
      const t = (document.getElementById('vpToast') || {}).textContent || '';
      if (t && seen.indexOf(t) < 0) seen.push(t);
      await new Promise(function (r) { setTimeout(r, 50); });
    }
    return { seen: seen };
  });
  assert.ok(!out.err, out.err);
  assert.ok(!out.seen.some(function (t) { return /added to queue/.test(t); }),
    'a refused queue write must not claim the videos were queued; saw ' + JSON.stringify(out.seen.slice(0, 3)));
  assert.ok(out.seen.some(function (t) { return /storage is full or blocked/.test(t); }),
    'the storage note must appear: ' + JSON.stringify(out.seen));
  assert.deepEqual(errors, []);
  console.log('PASS a refused history day queue write is not claimed');
}).catch(e => { console.error(e); process.exitCode = 1; });
