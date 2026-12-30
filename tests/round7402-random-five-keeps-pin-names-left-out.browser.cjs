// Random 5 pushed each picked favourite into the queue as {id, title}, so a pinned favourite lost its pin and note on
// the way in - and when the queue had room for fewer than five, the rest were dropped without a word.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  // Phase 1: one pinned favourite, empty queue - the pin and the note must travel.
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], hist: [], later: [],
      favs: [{ id: 'r5f00000001', title: 'Pinned favourite', pin: true, why: 'watch tonight' }]
    }));
  });
  await boot();
  const one = await p.evaluate(async () => {
    const btn = document.getElementById('favRand5Btn');
    if (!btn) return { why: 'no Random 5 chip' };
    btn.click();
    await new Promise(r => setTimeout(r, 400));
    return { queue: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || [] };
  });
  assert.ok(!one.why, one.why);
  const row = one.queue.find(x => x.id === 'r5f00000001');
  assert.ok(row, 'the favourite reached the queue: ' + JSON.stringify(one.queue));
  assert.equal(row.pin, true, 'the pin survives: ' + JSON.stringify(row));
  assert.equal(row.why, 'watch tonight', 'the note survives: ' + JSON.stringify(row));

  // Phase 2: room for two of five - the three that did not fit must be named.
  await p.evaluate(() => {
    const queue = [];
    for (let i = 1; i <= 48; i++) queue.push({ id: 'r5q' + String(i).padStart(8, '0'), title: 'Queued ' + i });
    const favs = [];
    for (let i = 1; i <= 5; i++) favs.push({ id: 'r5p' + String(i).padStart(8, '0'), title: 'Fav ' + i });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue, hist: [], favs, later: [] }));
  });
  await boot();
  const two = await p.evaluate(async () => {
    document.getElementById('favRand5Btn').click();
    await new Promise(r => setTimeout(r, 400));
    return { toast: (document.getElementById('vpToast') || {}).textContent || '', queue: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || [] };
  });
  assert.equal(two.queue.length, 50, 'the queue filled to its cap: ' + two.queue.length);
  assert.match(two.toast, /2 videos added to the queue/, 'the note says what landed: ' + two.toast);
  assert.match(two.toast, /3 not added/, 'and names the three that did not fit: ' + two.toast);
  assert.deepEqual(errors, []);
  console.log('PASS Random 5 keeps a pinned favourite pinned and names the videos that did not fit');
}).catch(e => { console.error(e); process.exitCode = 1; });
