// GUARD-BUDGET: 90 s
// Stack guard 2: the timed-notes finder counts what it found and names each hit.
//
// Measured on the tree at 16790 with a timed note on each of two videos: typing a word both notes hold answers
// "Showing 2 of 2" over two rows, each carrying its video's title, its time and the note's words. Pinned because the
// finder reads the store fresh on every run (round 9804/10418) and a stale count over a correct list is the failure
// this card has had before.
const assert = require('node:assert/strict');
const A = 'dQw4w9WgXcQ', B = 'aaaaaaaaaaa';

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(([A, B]) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: A, title: 'fixture one' }, { id: B, title: 'fixture two' }], favs: [], later: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-tnotes306.v1', JSON.stringify({ [A]: [{ t: 5, x: 'alpha note', w: 1 }], [B]: [{ t: 65, x: 'beta note', w: 1 }] }));
  }, [A, B]);
  await boot();
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const c = document.getElementById('tnoteFindCard383'); if (c) { c.open = true; const s = c.querySelector('summary'); if (s) s.click(); } });
  await p.waitForTimeout(700);
  await p.evaluate(() => { const i = document.getElementById('tnoteFindIn383'); if (i) { i.hidden = false; i.value = 'note'; i.dispatchEvent(new Event('input', { bubbles: true })); } });
  await p.waitForTimeout(900);
  const msg = await p.evaluate(() => (document.getElementById('tnoteFindMsg383') || {}).textContent || '');
  const out = await p.evaluate(() => (document.getElementById('tnoteFindOut383') || {}).innerText || '');
  assert.match(msg, /Showing 2 of 2/, 'the finder counts both hits: ' + JSON.stringify(msg));
  assert.match(out, /fixture one/, 'the first hit names its video: ' + JSON.stringify(out));
  assert.match(out, /fixture two/, 'the second hit names its video: ' + JSON.stringify(out));
  assert.match(out, /0:05/, 'the first hit carries its time: ' + JSON.stringify(out));
  assert.match(out, /1:05/, 'the second hit carries its time: ' + JSON.stringify(out));
  assert.deepEqual(errors, [], 'the page threw nothing: ' + JSON.stringify(errors));
  console.log('PASS the timed-notes finder counts and names its hits');
}).catch(e => { console.error('FAIL', e && e.message); process.exit(1); });
