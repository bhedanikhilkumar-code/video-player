// Round 12854 (w3-storage): the Recommended shelf deletes a row no reader can use from the map in memory and never writes the
// cleaned map back, so the store keeps the row for good and every render deletes it again. The shelf shows the right rows
// either way - which is why this survived - while the device carries rows nothing can read and the storage card counts them.
//
// The test plants a good row and two junk ones, boots, and asks the store what it holds: the junk rows are gone from it,
// and the good row is still on the shelf.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    localStorage.setItem('vp-lphist.v1', JSON.stringify({ 'good.mp4': { p: 1, t: 1000, d: 600 }, 'junk.mp4': null, 'str.mp4': 'oops' }));
  });
  await boot();
  await p.waitForTimeout(1500);
  const out = await p.evaluate(() => ({
    keys: Object.keys(JSON.parse(localStorage.getItem('vp-lphist.v1') || '{}')),
    good: (JSON.parse(localStorage.getItem('vp-lphist.v1') || '{}'))['good.mp4'],
    shelf: (document.getElementById('lpRecsList505') || {}).textContent || ''
  }));
  assert.deepEqual(out.keys, ['good.mp4'], 'the store holds the readable row and nothing else; it holds ' + JSON.stringify(out.keys));
  assert.ok(out.good && out.good.p === 1 && out.good.t === 1000, 'the readable row came through untouched');
  assert.match(out.shelf, /good\.mp4/, 'and it is still on the shelf; the shelf reads ' + JSON.stringify(out.shelf.slice(0, 120)));
  assert.deepEqual(errors, []);
  console.log('PASS the shelf writes back the rows it could not read');
}).catch(error => { console.error(error); process.exitCode = 1; });
