// The row-level "Add to queue" chip rebuilt the row as {id, title}, so a pinned favourite or Watch later video arrived
// in the queue unpinned - and the queue's clean-up chips (Drop 30+ min, Dedupe, Keep next 10) may then remove it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], hist: [],
      later: [{ id: 'rowp0000001', title: 'Pinned parked', pin: true, why: 'keep me', ts: Date.now() }],
      favs: []
    }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const lib = document.getElementById('library');
    if (lib && lib.classList.contains('sec-collapsed')) document.querySelector('#library .sec-toggle').click();
    await new Promise(r => setTimeout(r, 400));
    const chip = document.querySelector('.q-add-chip');
    if (!chip) return { why: 'no queue chip', queue: [] };
    chip.click();
    await new Promise(r => setTimeout(r, 400));
    return { queue: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || [] };
  });
  assert.ok(!out.why, out.why);
  assert.equal(out.queue.length, 1, 'the row reached the queue: ' + JSON.stringify(out.queue));
  assert.equal(out.queue[0].pin, true, 'the pin survives the move to the queue: ' + JSON.stringify(out.queue[0]));
  assert.equal(out.queue[0].why, 'keep me', 'the note survives too: ' + JSON.stringify(out.queue[0]));
  assert.deepEqual(errors, []);
  console.log('PASS the row queue chip keeps a pinned row pinned');
}).catch(e => { console.error(e); process.exitCode = 1; });
