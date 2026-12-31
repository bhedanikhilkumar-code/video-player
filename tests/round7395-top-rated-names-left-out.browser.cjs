// "Save top rated as a playlist" kept the best 50 rated videos and said nothing about the rest.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const favs = [], rates = {};
  for (let i = 0; i < 53; i++) { favs.push({ id: 'top' + String(i).padStart(8, '0'), title: 'Rated ' + i }); rates[favs[i].id] = 4; }
  await p.evaluate(({ list, r }) => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], hist: [], later: [], favs: list }));
    localStorage.setItem('vp-rate.v1', JSON.stringify(r));
  }, { list: favs, r: rates });
  await boot();
  const out = await p.evaluate(async () => {
    const btn = document.getElementById('rbSavePlBtn');
    if (!btn) return { why: 'no save top rated chip' };
    btn.click();
    await new Promise(r => setTimeout(r, 500));
    const pls = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]');
    return { items: pls.length ? pls[0].items.length : 0, text: (document.getElementById('vpToast') || {}).textContent || '' };
  });
  assert.ok(!out.why, out.why);
  assert.equal(out.items, 50, 'the playlist still caps at 50: ' + out.items);
  assert.ok(/3\b/.test(out.text) && /left out/.test(out.text), 'the toast names the three left out: ' + out.text);
  assert.deepEqual(errors, []);
  console.log('PASS Save top rated as a playlist names the videos the 50 cap left out');
}).catch(e => { console.error(e); process.exitCode = 1; });
