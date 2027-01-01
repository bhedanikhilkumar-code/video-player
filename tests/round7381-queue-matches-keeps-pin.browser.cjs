// "Queue matches" rebuilt each hit as {id, title}, so a pinned favourite or Watch later video found by the search
// arrived in the queue unpinned and without its note - and the queue's clean-up chips may then drop it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], hist: [], favs: [],
      later: [{ id: 'qmt00000001', title: 'Queue match lecture', pin: true, why: 'watch twice', ts: Date.now() }]
    }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const s = document.getElementById('libSearch');
    if (!s) return { why: 'no search box' };
    s.value = 'queue match';
    s.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise(r => setTimeout(r, 300));
    const btn = document.getElementById('libQueueMatchBtn');
    if (!btn) return { why: 'no queue matches chip' };
    btn.click();
    await new Promise(r => setTimeout(r, 400));
    return { queue: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || [] };
  });
  assert.ok(!out.why, out.why);
  assert.equal(out.queue.length, 1, 'the match reached the queue: ' + JSON.stringify(out.queue));
  assert.equal(out.queue[0].pin, true, 'the pin survives: ' + JSON.stringify(out.queue[0]));
  assert.equal(out.queue[0].why, 'watch twice', 'the note survives: ' + JSON.stringify(out.queue[0]));
  assert.deepEqual(errors, []);
  console.log('PASS queue matches keep a pinned row pinned');
}).catch(e => { console.error(e); process.exitCode = 1; });
