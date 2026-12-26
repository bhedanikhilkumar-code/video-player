// Run: node tests/round7461-offline-inbox-refused.browser.cjs
// Round 7461: offWrite() swallowed a refused write, so the Saved-while-offline inbox said "Saved while
// offline - it will wait here for internet." while the device had stored nothing, and its Queue all chip
// said the links joined the queue whatever the library write returned. Both wait for the write now, the
// duplicate message still fires, and the storage note is the only thing said when a write is refused.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-offline-links.v1', JSON.stringify([{ id: 'eee00000001', at: 1 }, { id: 'eee00000002', at: 2 }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  // the stub has to be installed after the page loads, or the reload drops it
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-offline-links.v1' || k === 'vp-library.v1') throw new Error('QuotaExceededError');
      return orig.call(this, k, v);
    };
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: function () { return false; } });
  });
  const out = await p.evaluate(async () => {
    const seen = [];
    const grab = async () => {
      for (let i = 0; i < 20; i++) {
        const t = (document.getElementById('vpToast') || {}).textContent || '';
        if (t && seen.indexOf(t) < 0) seen.push(t);
        await new Promise(function (r) { setTimeout(r, 50); });
      }
    };
    const input = document.getElementById('linkInput'), load = document.getElementById('loadBtn');
    if (!input || !load) return { err: 'the link box was not found' };
    // a link already waiting: the duplicate message must still fire
    input.value = 'https://youtu.be/eee00000001'; load.click(); await grab();
    // a new link: the add is refused, so nothing may claim it was kept
    input.value = 'https://youtu.be/eee00000009'; load.click(); await grab();
    // and Queue all on a refused library write may not claim the links joined the queue
    const all = document.getElementById('offQueueAll484');
    if (!all) return { err: 'the Queue all chip was not found', seen: seen };
    all.click(); await grab();
    return { seen: seen };
  });
  assert.ok(!out.err, out.err);
  assert.ok(out.seen.some(function (t) { return /This link was already saved/.test(t); }),
    'the duplicate message must still fire: ' + JSON.stringify(out.seen));
  assert.ok(!out.seen.some(function (t) { return /Saved while offline/.test(t); }),
    'a refused inbox write must not claim the link was kept: ' + JSON.stringify(out.seen.slice(0, 4)));
  assert.ok(!out.seen.some(function (t) { return /link[s]? added to the queue/.test(t); }),
    'a refused library write must not claim the links were queued: ' + JSON.stringify(out.seen.slice(0, 4)));
  assert.ok(out.seen.some(function (t) { return /storage is full or blocked/.test(t); }),
    'the storage note must appear: ' + JSON.stringify(out.seen));
  assert.deepEqual(errors, []);
  console.log('PASS a refused offline inbox write is not claimed');
}).catch(e => { console.error(e); process.exitCode = 1; });
