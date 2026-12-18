// A playlist's Add to queue chip appended what fit under the 50-video cap and said "Added 2 videos to the queue." -
// the rest of the playlist vanished without a word.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const queue = [];
    for (let i = 1; i <= 48; i++) queue.push({ id: 'paq' + String(i).padStart(8, '0'), title: 'Queued ' + i });
    const items = [];
    for (let i = 1; i <= 5; i++) items.push({ id: 'pap' + String(i).padStart(8, '0'), title: 'Playlist ' + i });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue, hist: [], favs: [], later: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Mix7401', items }]));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const btn = [...document.querySelectorAll('button')].find(b => (b.getAttribute('aria-label') || '') === 'Add to queue: Mix7401');
    if (!btn) return { why: 'no Add to queue chip for the playlist' };
    btn.click();
    await new Promise(r => setTimeout(r, 400));
    return { msg: (document.getElementById('plMsg') || {}).textContent || '', queue: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || [] };
  });
  assert.ok(!out.why, out.why);
  assert.equal(out.queue.length, 50, 'the queue filled to its cap: ' + out.queue.length);
  assert.match(out.msg, /Added 2 videos to the queue/, 'the note says what landed: ' + out.msg);
  assert.match(out.msg, /3 not added/, 'and names the three that did not fit: ' + out.msg);
  assert.deepEqual(errors, []);
  console.log('PASS A playlist\'s Add to queue names the videos that did not fit');
}).catch(e => { console.error(e); process.exitCode = 1; });
