// The Clear chips on Favourites and Watch later removed pinned rows without a word, while every other bulk clean-up
// in the app protects a pin. The wipe stays, but the toast now says how many pinned videos went with it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], hist: [],
      favs: [{ id: 'clp00000001', title: 'Pinned fav', pin: true }, { id: 'clp00000002', title: 'Plain fav' }],
      later: [{ id: 'clp00000003', title: 'Pinned parked', pin: true, ts: Date.now() }, { id: 'clp00000004', title: 'Plain parked', ts: Date.now() - 1000 }]
    }));
  });
  await boot();
  const favOut = await p.evaluate(async () => {
    const btn = document.getElementById('favClearBtn');
    if (!btn) return { why: 'no favourites clear chip' };
    btn.click();
    await new Promise(r => setTimeout(r, 300));
    return { text: (document.getElementById('vpToast') || {}).textContent || '', favs: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').favs };
  });
  assert.ok(!favOut.why, favOut.why);
  assert.equal(favOut.favs.length, 0, 'favourites cleared: ' + JSON.stringify(favOut.favs));
  assert.ok(/1 pinned video/.test(favOut.text), 'the toast names the pinned favourite: ' + favOut.text.slice(0, 400));
  const laterOut = await p.evaluate(async () => {
    const btn = document.getElementById('laterClearBtn');
    if (!btn) return { why: 'no Watch later clear chip' };
    btn.click();
    await new Promise(r => setTimeout(r, 300));
    return { text: (document.getElementById('vpToast') || {}).textContent || '', later: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').later };
  });
  assert.ok(!laterOut.why, laterOut.why);
  assert.equal(laterOut.later.length, 0, 'Watch later cleared: ' + JSON.stringify(laterOut.later));
  assert.ok(/1 pinned video/.test(laterOut.text), 'the toast names the pinned parked row: ' + laterOut.text.slice(0, 400));
  assert.deepEqual(errors, []);
  console.log('PASS both Clear chips say how many pinned videos they cleared');
}).catch(e => { console.error(e); process.exitCode = 1; });
