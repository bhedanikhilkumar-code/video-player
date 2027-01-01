// Round 16840 (lane w27, library): the open Let-go-of-favourites card follows a removed favourite.
//
// The card lists what you can let go of. A favourite's own Remove goes through paintFavs10014 - the light favourites
// repaint - not renderLib, and the card was only repainted from renderLib. Measured with three favourites, the card open:
// the row was removed from the store and the card still listed it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const card = () => p.evaluate(() => {
    const c = document.getElementById('favLetGoCard');
    const rows = Array.from(document.querySelectorAll('#lgList .lg-r'));
    let store = 0;
    try { store = (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').favs || []).length; } catch (e) {}
    return {
      open: c ? !!c.open : null,
      rows: rows.length,
      titles: rows.map((r) => (r.querySelector('.lg-t') || r).textContent.replace(/\s+/g, ' ').trim().slice(0, 24)),
      buttons: rows[0] ? Array.from(rows[0].querySelectorAll('button')).map((b) => (b.textContent || '').trim().slice(0, 20)) : [],
      store,
    };
  });

  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-lang-offer.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      favs: [{ id: 'aaaaaaaaaaa', title: 'Alpha Song' }, { id: 'bbbbbbbbbbb', title: 'Beta Clip' }, { id: 'ccccccccccc', title: 'Gamma Talk' }],
      later: [], queue: [], hist: [], playlists: [],
    }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1500);

  await p.evaluate(() => {
    const c = document.getElementById('favLetGoCard');
    if (c) { c.open = true; c.dispatchEvent(new Event('toggle', { bubbles: true })); }
  });
  await p.waitForTimeout(900);
  const before = await card();
  console.log('card open: ' + JSON.stringify(before));
  assert.equal(before.rows, 3, 'the card lists all three favourites: ' + JSON.stringify(before));
  assert.equal(before.store, 3, 'and the store holds three: ' + JSON.stringify(before));

  // Remove a favourite from the favourites list itself - the light paint path (paintFavs10014), not renderLib.
  const clicked = await p.evaluate(() => {
    const row = document.querySelector('#favList li');
    if (!row) return 'no-row';
    const bs = Array.from(row.querySelectorAll('button'));
    const b = bs.find((x) => /remove|unsave|let go/i.test(x.textContent || '')) || bs[bs.length - 1];
    if (!b) return 'no-button';
    b.click();
    return (b.textContent || '').trim().slice(0, 24);
  });
  await p.waitForTimeout(1200);
  const after = await card();
  console.log('after Remove (' + clicked + '): ' + JSON.stringify(after));
  assert.equal(after.store, 2, 'the favourite is gone from the store: ' + JSON.stringify(after));
  assert.equal(after.rows, after.store, 'the open card lists exactly what the store holds: ' + JSON.stringify(after));
});
