// Add to queue in the Select videos panel rebuilt each ticked row as {id, title}, so a pinned row arrived in the queue
// unpinned and without its note - and the queue's clean-up chips could then drop it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], hist: [], favs: [],
      later: [{ id: 'slq00000001', title: 'Select pinned', pin: true, why: 'pick me', ts: Date.now() }]
    }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const btn = document.getElementById('selBtn');
    const src = document.getElementById('selSrc');
    if (!btn || !src) return { why: 'no select panel' };
    btn.click();
    await new Promise(r => setTimeout(r, 300));
    src.value = 'later';
    src.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise(r => setTimeout(r, 300));
    document.getElementById('selAll').click();
    await new Promise(r => setTimeout(r, 200));
    document.getElementById('selQueue').click();
    await new Promise(r => setTimeout(r, 400));
    return { queue: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || [] };
  });
  assert.ok(!out.why, out.why);
  const row = out.queue.find(x => x.id === 'slq00000001');
  assert.ok(row, 'the ticked row reached the queue: ' + JSON.stringify(out.queue));
  assert.equal(row.pin, true, 'the pin survives: ' + JSON.stringify(row));
  assert.equal(row.why, 'pick me', 'the note survives: ' + JSON.stringify(row));
  assert.deepEqual(errors, []);
  console.log('PASS Add to queue in the Select panel keeps a pinned row pinned');
}).catch(e => { console.error(e); process.exitCode = 1; });
