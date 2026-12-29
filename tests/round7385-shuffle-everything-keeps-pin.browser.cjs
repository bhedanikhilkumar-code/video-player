// "Shuffle play everything" rebuilt each saved row as {id, title}, so a pinned favourite or Watch later video arrived in
// the shuffled queue unpinned and without its note - and the queue's clean-up chips could then drop it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], hist: [], favs: [],
      later: [
        { id: 'shf00000001', title: 'Shuffle pinned', pin: true, why: 'must keep', ts: Date.now() },
        { id: 'shf00000002', title: 'Shuffle plain', ts: Date.now() - 1000 }
      ]
    }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const btn = document.getElementById('qAllShufBtn475');
    if (!btn) return { why: 'no shuffle everything chip' };
    btn.click();
    await new Promise(r => setTimeout(r, 500));
    return { queue: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || [] };
  });
  assert.ok(!out.why, out.why);
  const row = out.queue.find(x => x.id === 'shf00000001');
  assert.ok(row, 'the pinned row reached the queue: ' + JSON.stringify(out.queue));
  assert.equal(row.pin, true, 'the pin survives: ' + JSON.stringify(row));
  assert.equal(row.why, 'must keep', 'the note survives: ' + JSON.stringify(row));
  // The same rebuild sat in the list shuffle chips; Shuffle play Watch later shares the fix.
  const laterOut = await p.evaluate(async () => {
    const btn = document.getElementById('laterShufBtn');
    if (!btn) return { why: 'no Watch later shuffle chip' };
    btn.click();
    await new Promise(r => setTimeout(r, 500));
    return { queue: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || [] };
  });
  assert.ok(!laterOut.why, laterOut.why);
  const laterRow = laterOut.queue.find(x => x.id === 'shf00000001');
  assert.ok(laterRow, 'the pinned row reached the shuffled queue: ' + JSON.stringify(laterOut.queue));
  assert.equal(laterRow.pin, true, 'the pin survives a list shuffle: ' + JSON.stringify(laterRow));
  assert.equal(laterRow.why, 'must keep', 'the note survives a list shuffle: ' + JSON.stringify(laterRow));
  assert.deepEqual(errors, []);
  console.log('PASS shuffle play keeps a pinned row pinned, in both the everything chip and a list chip');
}).catch(e => { console.error(e); process.exitCode = 1; });
