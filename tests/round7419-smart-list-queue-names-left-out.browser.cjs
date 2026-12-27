// The Smart list's "Queue all" stopped at the 50-video queue cap and still said "Queued the smart list."; with the
// queue full it said the videos were already in the queue.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const q = [];
    for (let i = 1; i <= 48; i++) q.push({ id: 'qsl' + String(i).padStart(8, '0'), title: 'Queued ' + i });
    const later = [];
    for (let i = 1; i <= 3; i++) later.push({ id: 'qsm' + String(i).padStart(8, '0'), title: 'Saved ' + i, ts: Date.now() - i * 60000 });
    localStorage.setItem('vp-library.v1', JSON.stringify({ qcur: null, queue: q, hist: [], favs: [], later }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, smartList478: { on: true, later: true, favs: false, pl: false, hist: false, unw: true, maxLen: 0 } }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const btn = document.getElementById('slQueueBtn478');
    if (!btn) return { why: 'no Smart list queue chip' };
    btn.click();
    await new Promise(r => setTimeout(r, 500));
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { toast: (document.getElementById('vpToast') || {}).textContent || '', queue: (lib.queue || []).length };
  });
  assert.ok(!out.why, out.why);
  assert.equal(out.queue, 50, 'the queue filled up to its cap: ' + out.queue);
  assert.match(out.toast, /Queued the smart list\./, 'the note still says what landed: ' + out.toast);
  assert.match(out.toast, /1 left out - the queue holds 50 videos\./, 'and names what the cap kept out: ' + out.toast);
  assert.deepEqual(errors, []);
  console.log('PASS the Smart list queue chip names what the 50-video queue cap kept out');
}).catch(e => { console.error(e); process.exitCode = 1; });
