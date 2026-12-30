// Round 12882 (w3-storage): the shelf skips a position row it cannot read and leaves it in the store for good.
//
// The render reads a place as a bare number (the shape every device held before 9384) or as a record with a time. A
// string, a null, or a record whose time is zero is skipped - and, until this round, left in vp-lp-pos.v1 forever, where
// no reader looks at it again. Round 12854 closed the same hole for the history map beside it.
//
// The test plants one readable position of each shape and three junk ones, boots, and asks the store what it holds: the
// two readable rows stay and the three junk rows are gone.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    localStorage.setItem('vp-lphist.v1', JSON.stringify({ 'good.mp4': { p: 1, t: 1000, d: 600 }, 'bare.mp4': { p: 1, t: 900, d: 600 } }));
    localStorage.setItem('vp-lp-pos.v1', JSON.stringify({
      'good.mp4|v1': { t: 30 },
      'bare.mp4|v1': 45,
      'junk.mp4|v1': 'oops',
      'null.mp4|v1': null,
      'zero.mp4|v1': { t: 0 }
    }));
  });
  await boot();
  await p.waitForTimeout(1200);
  const out = await p.evaluate(() => ({
    pos: Object.keys(JSON.parse(localStorage.getItem('vp-lp-pos.v1') || '{}')),
    good: (JSON.parse(localStorage.getItem('vp-lp-pos.v1') || '{}'))['good.mp4|v1'],
    bare: (JSON.parse(localStorage.getItem('vp-lp-pos.v1') || '{}'))['bare.mp4|v1'],
    shelf: (document.getElementById('lpRecsList505') || {}).textContent || ''
  }));
  assert.deepEqual(out.pos.sort(), ['bare.mp4|v1', 'good.mp4|v1'], 'the store holds the two readable positions and nothing else; it holds ' + JSON.stringify(out.pos));
  assert.equal(out.good && out.good.t, 30, 'the record-shaped position came through untouched');
  assert.equal(out.bare, 45, 'and so did the bare number the older builds wrote');
  assert.match(out.shelf, /good\.mp4/, 'the readable row is still on the shelf; it reads ' + JSON.stringify(out.shelf.slice(0, 120)));
  assert.deepEqual(errors, []);
  console.log('PASS the shelf writes back the positions it could not read');
}).catch(error => { console.error(error); process.exitCode = 1; });
