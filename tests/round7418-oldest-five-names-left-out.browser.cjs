// "Oldest 5" stopped at the 50-video queue cap and still said "2 videos added to the queue"; with the queue full it
// said every Watch later video was snoozed, watched or already queued.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const q = [];
    for (let i = 1; i <= 48; i++) q.push({ id: 'qol' + String(i).padStart(8, '0'), title: 'Queued ' + i });
    const later = [];
    for (let i = 1; i <= 5; i++) later.push({ id: 'qlt' + String(i).padStart(8, '0'), title: 'Waiting ' + i, ts: Date.now() - i * 60000 });
    localStorage.setItem('vp-library.v1', JSON.stringify({ qcur: null, queue: q, hist: [], favs: [], later }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const btn = [...document.querySelectorAll('button')].find(b => (b.getAttribute('aria-label') || '') === 'Queue the 5 Watch later videos that have waited longest');
    if (!btn) return { why: 'no Oldest 5 chip' };
    btn.click();
    await new Promise(r => setTimeout(r, 500));
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { toast: (document.getElementById('vpToast') || {}).textContent || '', queue: (lib.queue || []).length };
  });
  assert.ok(!out.why, out.why);
  assert.equal(out.queue, 50, 'the queue filled up to its cap: ' + out.queue);
  assert.match(out.toast, /2 videos added to the queue/, 'the note still says what landed: ' + out.toast);
  assert.match(out.toast, /3 left out - the queue holds 50 videos\./, 'and names what the cap kept out: ' + out.toast);
  assert.deepEqual(errors, []);
  console.log('PASS Oldest 5 names the videos the 50-video queue cap kept out');
}).catch(e => { console.error(e); process.exitCode = 1; });
