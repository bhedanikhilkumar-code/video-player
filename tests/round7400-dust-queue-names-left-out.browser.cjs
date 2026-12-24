// The Dust off favourites card queued what fit under the 50-video cap and said "2 favourites added to the queue",
// while the favourites that did not fit vanished without a word.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const queue = [];
    for (let i = 1; i <= 48; i++) queue.push({ id: 'dsq' + String(i).padStart(8, '0'), title: 'Queued ' + i });
    const favs = [
      { id: 'dsf00000001', title: 'Dust one', pin: true, why: 'keep' },
      { id: 'dsf00000002', title: 'Dust two' },
      { id: 'dsf00000003', title: 'Dust three' }
    ];
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue, hist: [], favs, later: [] }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const btn = document.getElementById('dustAll');
    if (!btn) return { why: 'no Queue these chip' };
    btn.click();
    await new Promise(r => setTimeout(r, 400));
    return { toast: (document.getElementById('vpToast') || {}).textContent || '', queue: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || [] };
  });
  assert.ok(!out.why, out.why);
  assert.equal(out.queue.length, 50, 'the queue filled to its cap: ' + out.queue.length);
  assert.match(out.toast, /2 favourites added to the queue/, 'the note says what landed: ' + out.toast);
  assert.match(out.toast, /1 not added/, 'and names the one that did not fit: ' + out.toast);
  const first = out.queue.find(x => x.id === 'dsf00000001');
  assert.ok(first, 'the pinned favourite reached the queue');
  assert.equal(first.pin, true, 'with its pin: ' + JSON.stringify(first));
  assert.deepEqual(errors, []);
  console.log('PASS Dust off favourites names the video it could not queue');
}).catch(e => { console.error(e); process.exitCode = 1; });
