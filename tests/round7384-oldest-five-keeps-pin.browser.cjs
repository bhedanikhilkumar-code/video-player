// "Oldest 5" on Watch later rebuilt each parked row as {id, title}, so a pinned row (and its saved note) arrived in the
// queue unpinned, and the queue's clean-up chips could then drop it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const now = Date.now();
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], hist: [], favs: [],
      later: [
        { id: 'ofv00000001', title: 'Oldest pinned', pin: true, why: 'start with this', ts: now - 30 * 864e5 },
        { id: 'ofv00000002', title: 'Second oldest', ts: now - 20 * 864e5 },
        { id: 'ofv00000003', title: 'Third oldest', ts: now - 10 * 864e5 }
      ]
    }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const btn = document.getElementById('laterOldBtn');
    if (!btn) return { why: 'no oldest chip' };
    btn.click();
    await new Promise(r => setTimeout(r, 400));
    return { queue: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || [] };
  });
  assert.ok(!out.why, out.why);
  const row = out.queue.find(x => x.id === 'ofv00000001');
  assert.ok(row, 'the oldest row reached the queue: ' + JSON.stringify(out.queue));
  assert.equal(row.pin, true, 'the pin survives: ' + JSON.stringify(row));
  assert.equal(row.why, 'start with this', 'the note survives: ' + JSON.stringify(row));
  assert.deepEqual(errors, []);
  console.log('PASS the Oldest 5 chip keeps a pinned row pinned');
}).catch(e => { console.error(e); process.exitCode = 1; });
