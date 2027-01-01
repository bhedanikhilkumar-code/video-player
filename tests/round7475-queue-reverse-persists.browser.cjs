// Run: node tests/round7475-queue-reverse-persists.browser.cjs
// Round 7475: the cross-tab merge added in round 7472 rebuilt the queue order from the stored copy, so a
// reorder made in this tab (Reverse order, Move to top) was written back as the old order - the chip said
// "Queue order reversed" and the queue came back exactly as it was. This test holds the behaviour the merge
// has to keep: a reorder survives the save and the reload.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [
      { id: 'aaa00000001', title: 'a' }, { id: 'bbb00000002', title: 'b' }, { id: 'ccc00000003', title: 'c' }
    ], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate(() => document.getElementById('reverseQueueBtn').click());
  await p.waitForTimeout(400);
  const after = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1')).queue.map(x => x.id));
  assert.deepEqual(after, ['ccc00000003', 'bbb00000002', 'aaa00000001'], 'Reverse order must reach the store, saw ' + JSON.stringify(after));
  await boot();
  const reloaded = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1')).queue.map(x => x.id));
  assert.deepEqual(reloaded, ['ccc00000003', 'bbb00000002', 'aaa00000001'], 'and must survive the reload, saw ' + JSON.stringify(reloaded));
  assert.deepEqual(errors, []);
  console.log('PASS a queue reorder survives the save and the reload');
}).catch(e => { console.error(e); process.exitCode = 1; });
