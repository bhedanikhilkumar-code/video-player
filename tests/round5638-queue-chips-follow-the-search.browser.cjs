// The queue chips that sweep a card walked the raw list (or the chip view), so with a search on
// the summary said "Showing 3 of 5 matching rows" and "Queue favourites" put all three favourites
// in the queue, the hidden one included. They now take the rows the card is drawing.
// Round 5638.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  const seed = () => p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t) => ({ id, title: t, dur: 600, ts: now - 10 });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [],
      later: [mk('llllllllll1', 'Later jazz one'), mk('llllllllll2', 'Later piano two')],
      favs: [mk('ffffffffff1', 'Fav jazz one'), mk('ffffffffff2', 'Fav jazz two'), mk('ffffffffff3', 'Fav piano three')],
      hist: [],
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  const queued = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1')).queue.map((x) => x.title));
  const openLibrary = () => p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  const click = (id) => p.evaluate((i) => document.getElementById(i).click(), id);

  await seed();
  await boot();
  await openLibrary();
  await p.waitForTimeout(700);

  // A search that hides one favourite and one Watch later row.
  await p.fill('#libSearch', 'jazz');
  await p.waitForTimeout(700);
  const shown = await p.evaluate(() => ({
    favs: [...document.querySelectorAll('#favList li[data-vid]')].filter((li) => li.checkVisibility()).length,
    later: [...document.querySelectorAll('#laterList li[data-vid]')].filter((li) => li.checkVisibility()).length,
  }));
  assert.deepEqual(shown, { favs: 2, later: 1 }, 'the search shows two favourites and one Watch later row (' + JSON.stringify(shown) + ')');

  await click('favQueueBtn');
  await p.waitForTimeout(800);
  assert.deepEqual(await queued(), ['Fav jazz one', 'Fav jazz two'], 'Queue favourites adds only the favourites on screen (' + JSON.stringify(await queued()) + ')');

  await click('laterQueueBtn');
  await p.waitForTimeout(800);
  assert.deepEqual(await queued(), ['Fav jazz one', 'Fav jazz two', 'Later jazz one'], 'Queue Watch later adds only the row on screen (' + JSON.stringify(await queued()) + ')');

  // Clearing the search brings the rest back into reach.
  await p.fill('#libSearch', '');
  await p.waitForTimeout(700);
  await click('favQueueBtn');
  await p.waitForTimeout(800);
  assert.deepEqual(await queued(), ['Fav jazz one', 'Fav jazz two', 'Later jazz one', 'Fav piano three'], 'with no search the chip sweeps the whole card again (' + JSON.stringify(await queued()) + ')');

  // A rules-only search narrows them the same way.
  await p.fill('#libSearch', 'is:long');
  await p.waitForTimeout(700);
  await click('favQueueTopBtn');
  await p.waitForTimeout(800);
  assert.deepEqual(await queued(), ['Fav jazz one', 'Fav jazz two', 'Later jazz one', 'Fav piano three'], 'nothing new to add once the card is already queued (' + JSON.stringify(await queued()) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the queue chips follow the search');
});
