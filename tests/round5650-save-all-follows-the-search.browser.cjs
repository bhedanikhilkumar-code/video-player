// "Save all to favourites" and "Save all to Watch later" walked the stored queue, so with a search
// showing one row they saved the rows the card was hiding. They take the rows on screen now.
// Round 5650.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  const seed = () => p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t) => ({ id, title: t, dur: 600, ts: now - 10 });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [mk('qqqqqqqqqq1', 'Queue jazz one'), mk('qqqqqqqqqq2', 'Queue piano two')], later: [], favs: [], hist: [] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  const lib = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1')));
  const openLibrary = () => p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });

  await seed();
  await boot();
  await openLibrary();
  await p.waitForTimeout(800);

  await p.fill('#libSearch', 'jazz');
  await p.waitForTimeout(800);
  await p.evaluate(() => document.getElementById('queueToFavBtn').click());
  await p.waitForTimeout(800);
  let l = await lib();
  assert.deepEqual(l.favs.map((x) => x.title), ['Queue jazz one'], 'Save all to favourites saves only the row on screen (' + JSON.stringify(l.favs) + ')');

  await p.evaluate(() => document.getElementById('queueToLaterBtn').click());
  await p.waitForTimeout(800);
  l = await lib();
  assert.deepEqual(l.later.map((x) => x.title), ['Queue jazz one'], 'Save all to Watch later too (' + JSON.stringify(l.later) + ')');

  // Clearing the search puts the whole queue back in reach.
  await p.fill('#libSearch', '');
  await p.waitForTimeout(800);
  await p.evaluate(() => document.getElementById('queueToFavBtn').click());
  await p.waitForTimeout(800);
  l = await lib();
  assert.deepEqual(l.favs.map((x) => x.title).sort(), ['Queue jazz one', 'Queue piano two'], 'with no search the whole queue is saved (' + JSON.stringify(l.favs) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS Save all to favourites and Watch later follow the search');
});
