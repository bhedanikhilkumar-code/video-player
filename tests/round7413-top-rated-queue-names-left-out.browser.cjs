// "Queue playlist top rated" stopped at the 50-video queue cap and still said "4 videos added to the queue";
// when the queue was already full it said the playlist had no 4/5-star videos at all.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const q = [];
    for (let i = 1; i <= 48; i++) q.push({ id: 'qtp' + String(i).padStart(8, '0'), title: 'Queued ' + i });
    const items = [], rate = {};
    for (let i = 1; i <= 4; i++) { const id = 'qtr' + String(i).padStart(8, '0'); items.push({ id, title: 'Rated ' + i }); rate[id] = 5; }
    localStorage.setItem('vp-library.v1', JSON.stringify({ qcur: null, queue: q, hist: [], favs: [], later: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'TR7413', items }]));
    localStorage.setItem('vp-rate.v1', JSON.stringify(rate));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const btn = [...document.querySelectorAll('button')].find(b => (b.getAttribute('aria-label') || '').startsWith("Queue this playlist's videos rated 4 or 5 stars, best first: TR7413"));
    if (!btn) return { why: 'no top rated chip for the playlist' };
    btn.click();
    await new Promise(r => setTimeout(r, 500));
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { toast: (document.getElementById('vpToast') || {}).textContent || '', queue: (lib.queue || []).length };
  });
  assert.ok(!out.why, out.why);
  assert.equal(out.queue, 50, 'the queue filled up to its cap: ' + out.queue);
  assert.match(out.toast, /2 videos added to the queue/, 'the note still says what landed: ' + out.toast);
  assert.match(out.toast, /2 left out - the queue holds 50 videos\./, 'and names the videos the cap kept out: ' + out.toast);
  assert.deepEqual(errors, []);
  console.log('PASS Queue playlist top rated names the videos the 50-video queue cap kept out');
}).catch(e => { console.error(e); process.exitCode = 1; });
