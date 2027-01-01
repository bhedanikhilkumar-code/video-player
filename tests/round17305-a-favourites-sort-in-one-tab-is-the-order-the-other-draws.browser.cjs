// Round 17305 (w3-storage): two tabs and the favourites sort - a sort in one tab is the order the other draws.
// Measured on the tip: favs seeded Zebra/Apple/Mango, tab A pressed the A-Z chip, its list read Apple/Mango/Zebra and tab
// B drew the same order within a second (the sort writes the library itself, so the library listener carries it). Two
// tabs disagreeing about the order of the same list is how a person removes the wrong row.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ favs: [
      { id: 'aaaaaaaaaaa', title: 'Zebra' }, { id: 'bbbbbbbbbbb', title: 'Apple' }, { id: 'ccccccccccc', title: 'Mango' },
    ], later: [], hist: [], queue: [], pls: [] }));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(900);
  const B = await p.context().newPage();
  B.setDefaultTimeout(30000);
  await B.goto(new URL(p.url()).origin + '/?tab=b', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(900);
  const order = (pg) => pg.evaluate(() => Array.prototype.map.call(document.querySelectorAll('#favList li .lib-open'), (b) => (b.textContent || '').trim()));
  const stored = (pg) => pg.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').favs || []).map((x) => x.title); } catch (e) { return null; } });
  const unsorted = ['Zebra', 'Apple', 'Mango'];
  assert.deepEqual(await order(p), unsorted, 'premise: the first tab draws the rows in their saved order');
  assert.deepEqual(await order(B), unsorted, 'premise: and so does the second');
  await p.bringToFront();
  const pressed = await p.evaluate(() => { const b = document.getElementById('favSortAzBtn'); if (!b) return false; b.scrollIntoView({ block: 'center' }); b.click(); return true; });
  assert.ok(pressed, 'the A-Z chip was on screen to press');
  await p.waitForTimeout(900);
  const sorted = ['Apple', 'Mango', 'Zebra'];
  assert.deepEqual(await order(p), sorted, 'the first tab draws them sorted');
  assert.deepEqual(await stored(p), sorted, 'and the device holds that order');
  await B.bringToFront();
  let theirs = null;
  for (let i = 0; i < 20; i++) { theirs = await order(B); if (JSON.stringify(theirs) === JSON.stringify(sorted)) break; await B.waitForTimeout(150); }
  assert.deepEqual(theirs, sorted, 'the other tab draws the order the first tab set: ' + JSON.stringify(theirs));
  assert.deepEqual(await stored(B), sorted, 'and reads the same store');
  assert.deepEqual(errors, []);
  console.log('PASS a favourites sort in one tab is the order the other tab draws');
}).catch((e) => { console.error(e); process.exitCode = 1; });
