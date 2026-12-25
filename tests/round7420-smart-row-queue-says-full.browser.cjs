// A Smart list row's "+ Queue" action with the queue already full said "those videos are already in your queue"
// instead of saying the queue is full.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const q = [];
    for (let i = 1; i <= 50; i++) q.push({ id: 'qsf' + String(i).padStart(8, '0'), title: 'Queued ' + i });
    const later = [{ id: 'qsm00000001', title: 'Saved one', ts: Date.now() - 60000 }, { id: 'qsm00000002', title: 'Saved two', ts: Date.now() - 120000 }];
    localStorage.setItem('vp-library.v1', JSON.stringify({ qcur: null, queue: q, hist: [], favs: [], later }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, smartList478: { on: true, later: true, favs: false, pl: false, hist: false, unw: true, maxLen: 0 } }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const row = document.querySelector('#slList478 button[aria-label^="+ Queue:"]');
    if (!row) return { why: 'no Add to queue action on a smart list row' };
    row.click();
    await new Promise(r => setTimeout(r, 400));
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { toast: (document.getElementById('vpToast') || {}).textContent || '', queue: (lib.queue || []).length };
  });
  assert.ok(!out.why, out.why);
  assert.equal(out.queue, 50, 'the queue is unchanged at its cap: ' + out.queue);
  assert.match(out.toast, /The queue is full at 50 videos\./, 'the note says the queue is full: ' + out.toast);
  assert.doesNotMatch(out.toast, /already in your queue/, 'not that the video was already queued: ' + out.toast);
  assert.deepEqual(errors, []);
  console.log('PASS a Smart list row says the queue is full instead of claiming the video is already queued');
}).catch(e => { console.error(e); process.exitCode = 1; });
