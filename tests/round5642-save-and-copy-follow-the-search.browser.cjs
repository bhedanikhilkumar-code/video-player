// With a search on, the card shows fewer rows than the list holds, and the chips that save or copy
// a whole card still took every stored row: Save as playlist made a list of favourites the card
// was hiding, and Copy list pasted them. Both follow the search now, in the card's order.
// Round 5642.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, errors, boot }) => {
  await c.grantPermissions(['clipboard-read', 'clipboard-write']);
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, ts) => ({ id, title: t, dur: 600, ts: ts || now - 10 });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [],
      later: [mk('llllllllll1', 'Later jazz one'), mk('llllllllll2', 'Later piano two')],
      favs: [mk('ffffffffff1', 'Fav jazz one'), mk('ffffffffff2', 'Fav jazz two'), mk('ffffffffff3', 'Fav piano three')],
      hist: [mk('hhhhhhhhhh1', 'Hist jazz one', now - 60), mk('hhhhhhhhhh2', 'Hist talk two', now - 120)],
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(800);
  const playlists = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]').map((pl) => ({ name: pl.name, items: pl.items.map((x) => x.title) })));
  const clip = () => p.evaluate(() => navigator.clipboard.readText());

  await p.fill('#libSearch', 'jazz');
  await p.waitForTimeout(800);

  // Save as playlist takes the favourites the card is drawing.
  await p.evaluate(() => document.getElementById('favPlBtn').click());
  await p.waitForTimeout(700);
  let pls = await playlists();
  const favPl = pls.find((x) => x.name === 'Favourites');
  assert.deepEqual(favPl && favPl.items, ['Fav jazz one', 'Fav jazz two'], 'Save as playlist holds the two on screen (' + JSON.stringify(pls) + ')');

  // Same for Watch later.
  await p.evaluate(() => document.getElementById('laterPlBtn').click());
  await p.waitForTimeout(700);
  pls = await playlists();
  const laterPl = pls.find((x) => x.name === 'Watch later');
  assert.deepEqual(laterPl && laterPl.items, ['Later jazz one'], 'Watch later saves the one row on screen (' + JSON.stringify(pls) + ')');

  // Copy list pastes the rows on screen, not the hidden ones.
  await p.evaluate(() => document.getElementById('favCopyBtn').click());
  await p.waitForTimeout(600);
  let text = await clip();
  assert.ok(/Fav jazz one/.test(text) && /Fav jazz two/.test(text), 'the clipboard holds both matches (' + text.slice(0, 80) + ')');
  assert.ok(!/Fav piano three/.test(text), 'and not the hidden favourite (' + text.slice(0, 120) + ')');

  await p.evaluate(() => document.getElementById('histCopyBtn').click());
  await p.waitForTimeout(600);
  text = await clip();
  assert.ok(/Hist jazz one/.test(text) && !/Hist talk two/.test(text), 'history copies the one match (' + text.slice(0, 120) + ')');

  // Clearing the search puts the whole card back in reach.
  await p.fill('#libSearch', '');
  await p.waitForTimeout(700);
  await p.evaluate(() => document.getElementById('favPlBtn').click());
  await p.waitForTimeout(700);
  pls = await playlists();
  const favPl2 = pls.filter((x) => /^Favourites/.test(x.name)).pop();
  assert.deepEqual(favPl2 && favPl2.items, ['Fav jazz one', 'Fav jazz two', 'Fav piano three'], 'with no search the whole card is saved again (' + JSON.stringify(pls) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS Save as playlist and Copy list follow the search');
});
