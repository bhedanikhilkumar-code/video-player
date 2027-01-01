// "Park the rest" moved the queue's upcoming rows into Watch later rebuilt as {id, title, ts}, so a pinned queue row
// arrived unpinned - the same loss the two save-the-queue chips had.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [
        { id: 'park0000001', title: 'Pinned upcoming', pin: true, why: 'finish this' },
        { id: 'park0000002', title: 'Plain upcoming' }
      ],
      favs: [], later: [], hist: []
    }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    document.getElementById('qParkBtn').click();
    await new Promise(r => setTimeout(r, 400));
    const d = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { later: d.later || [], queue: d.queue || [] };
  });
  assert.equal(out.later.length, 2, 'both rows parked: ' + JSON.stringify(out));
  const pinned = out.later.find(x => x.id === 'park0000001');
  assert.ok(pinned, 'the pinned row is in Watch later: ' + JSON.stringify(out.later));
  assert.equal(pinned.pin, true, 'the pin survives parking: ' + JSON.stringify(pinned));
  assert.equal(pinned.why, 'finish this', 'the note survives parking: ' + JSON.stringify(pinned));
  assert.deepEqual(errors, []);
  console.log('PASS parking the rest of the queue keeps a pinned row pinned');
}).catch(e => { console.error(e); process.exitCode = 1; });
