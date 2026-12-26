// The Yesterday chip queued what fit under the 50-video cap and said "2 videos added to the queue" - the rest of
// yesterday's videos vanished without a word.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const queue = [];
    for (let i = 1; i <= 48; i++) queue.push({ id: 'ysq' + String(i).padStart(8, '0'), title: 'Queued ' + i });
    const d = new Date(); d.setHours(0, 0, 0, 0);
    const y = d.getTime() - 43200000;
    const hist = [];
    for (let i = 1; i <= 5; i++) hist.push({ id: 'ysh' + String(i).padStart(8, '0'), title: 'Yesterday ' + i, ts: y - i * 1000, t: 30, dur: 600, done: false });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue, hist, favs: [], later: [] }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const btn = document.getElementById('histYestBtn');
    if (!btn) return { why: 'no Yesterday chip' };
    btn.click();
    await new Promise(r => setTimeout(r, 400));
    return { toast: (document.getElementById('vpToast') || {}).textContent || '', queue: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || [] };
  });
  assert.ok(!out.why, out.why);
  assert.equal(out.queue.length, 50, 'the queue filled to its cap: ' + out.queue.length);
  assert.match(out.toast, /2 videos added to the queue/, 'the note says what landed: ' + out.toast);
  assert.match(out.toast, /3 not added/, 'and names the three that did not fit: ' + out.toast);
  assert.deepEqual(errors, []);
  console.log('PASS The Yesterday chip names the videos that did not fit');
}).catch(e => { console.error(e); process.exitCode = 1; });
