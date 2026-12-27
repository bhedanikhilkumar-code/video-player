// Select videos -> Move to the other list rebuilt the row as {id, title}, so a pinned favourite moved to Watch later
// lost its pin and its "why" note, and a pinned Watch later row moved to Favourites lost its pin too.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], later: [], hist: [],
      favs: [{ id: 'move0000001', title: 'Pinned favourite', pin: true, why: 'watch again on Sunday' }]
    }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const lib = document.getElementById('library');
    if (lib && lib.classList.contains('sec-collapsed')) document.querySelector('#library .sec-toggle').click();
    await new Promise(r => setTimeout(r, 300));
    document.getElementById('selBtn').click();
    await new Promise(r => setTimeout(r, 300));
    const src = document.getElementById('selSrc');
    src.value = 'fav'; src.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise(r => setTimeout(r, 300));
    let cb = document.querySelector('.sel-cb');
    if (!cb) { document.getElementById('selAll').click(); await new Promise(r => setTimeout(r, 200)); }
    else { cb.click(); await new Promise(r => setTimeout(r, 200)); }
    document.getElementById('selMove').click();
    await new Promise(r => setTimeout(r, 400));
    const d = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { later: d.later || [], favs: d.favs || [] };
  });
  assert.equal(out.later.length, 1, 'the row moved to Watch later: ' + JSON.stringify(out));
  assert.equal(out.later[0].pin, true, 'the pin survives the move: ' + JSON.stringify(out.later[0]));
  assert.equal(out.later[0].why, 'watch again on Sunday', 'the why note survives the move: ' + JSON.stringify(out.later[0]));
  assert.deepEqual(errors, []);
  console.log('PASS moving a pinned favourite to Watch later keeps its pin and its note');
}).catch(e => { console.error(e); process.exitCode = 1; });
