// Round 17320 (lane w27, library): the undo puts the rows back in the order they held.
//
// Measured on the base with Watch later [Watched One, Fresh Two, Watched Three, Fav Four] where Fav Four is also a
// favourite: Tidy Watch later -> "Already watched to the end (2)" -> Remove -> Undo said "Watch later restored" and the
// list came back [Watched One, Fresh Two, Fav Four, Watched Three]. The undo itself writes the right order; the
// cross-tab merge rebuilds the list from both copies' positions, so the rows the store still held took their stored
// places (0 and 1) and the row the undo brought back landed after them.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  const seed = () => ({
    favs: [{ id: 'ddddddddddd', title: 'Fav Four' }], queue: [], playlists: [],
    later: [{ id: 'aaaaaaaaaaa', title: 'Watched One' }, { id: 'bbbbbbbbbbb', title: 'Fresh Two' },
      { id: 'ccccccccccc', title: 'Watched Three' }, { id: 'ddddddddddd', title: 'Fav Four' }],
    hist: [{ id: 'aaaaaaaaaaa', title: 'Watched One', done: true }, { id: 'ccccccccccc', title: 'Watched Three', done: true }],
  });
  const store = (pg) => pg.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').later || []).map((x) => x.title));
  const rows = (pg) => pg.evaluate(() => Array.from(document.querySelectorAll('#laterList .lib-item')).filter((e) => e.getClientRects().length > 0)
    .map((e) => (e.textContent || '').replace(/\s+/g, ' ').trim().split(/Remove|✓/)[0].trim()));
  const tidyRemoveWatched = async (pg) => {
    await pg.evaluate(() => { const b = Array.from(document.querySelectorAll('button')).find((x) => (x.textContent || '').trim() === 'Tidy Watch later'); if (b) b.click(); });
    await pg.waitForTimeout(600);
    const r = await pg.evaluate(() => { const row = Array.from(document.querySelectorAll('.bin-row')).find((x) => /watched to the end/i.test(x.textContent || '')); if (!row) return 'no-group'; const b = row.querySelector('button'); if (!b) return 'no-chip'; b.click(); return 'clicked'; });
    assert.equal(r, 'clicked', 'the watched group offers its Remove: ' + r);
    await pg.waitForTimeout(900);
  };
  const undo = async (pg) => {
    const r = await pg.evaluate(() => { const u = document.querySelector('.vp-undo:not(.vp-offer)'); if (!u) return 'no-undo'; u.click(); return 'clicked'; });
    assert.equal(r, 'clicked', 'the undo chip is on screen: ' + r);
    await pg.waitForTimeout(1100);
  };

  await p.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-lang-offer.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify(s));
  }, seed());
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1500);

  const before = await store(p);
  assert.deepEqual(before, ['Watched One', 'Fresh Two', 'Watched Three', 'Fav Four'], 'the list starts in this order: ' + JSON.stringify(before));

  await tidyRemoveWatched(p);
  const removed = await store(p);
  assert.deepEqual(removed, ['Fresh Two', 'Fav Four'], 'the tidy removed the two watched rows: ' + JSON.stringify(removed));

  await undo(p);
  const after = await store(p);
  const afterRows = await rows(p);
  console.log('after the undo: store ' + JSON.stringify(after) + ' rows ' + JSON.stringify(afterRows));
  assert.deepEqual(after, before, 'the undo puts the rows back in the order they held: ' + JSON.stringify(after));
  assert.deepEqual(afterRows, before, 'and the screen lists them in that order: ' + JSON.stringify(afterRows));
  assert.equal(new Set(after).size, after.length, 'no row is listed twice: ' + JSON.stringify(after));

  // The order is in the store, not just in this page: a second tab opens on the same list.
  const B = await c.newPage();
  await B.goto(origin + '/', { waitUntil: 'load' });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(1500);
  const inB = await store(B);
  assert.deepEqual(inB, before, 'a second tab opens on the same order: ' + JSON.stringify(inB));

  // Another tab removes a row, then this tab undoes its own tidy: the removed row stays removed and nothing is doubled.
  const removedInB = await B.evaluate(() => {
    const row = Array.from(document.querySelectorAll('#laterList .lib-item')).find((x) => /Fresh Two/.test(x.textContent || ''));
    if (!row) return 'no-row';
    const b = Array.from(row.querySelectorAll('button')).find((x) => /^Remove/.test(x.getAttribute('aria-label') || '') || /^Remove/.test((x.textContent || '').trim()));
    if (!b) return 'no-button';
    b.click();
    return 'clicked';
  });
  assert.equal(removedInB, 'clicked', 'the other tab removes a row: ' + removedInB);
  await B.waitForTimeout(900);
  assert.deepEqual(await store(B), ['Watched One', 'Watched Three', 'Fav Four'], 'the other tab removed Fresh Two: ' + JSON.stringify(await store(B)));

  await tidyRemoveWatched(p);
  await undo(p);
  const mixed = await store(p);
  const mixedRows = await rows(p);
  console.log('after the other tab removed one row and this tab undid its tidy: store ' + JSON.stringify(mixed) + ' rows ' + JSON.stringify(mixedRows));
  assert.equal(new Set(mixed).size, mixed.length, 'no row is listed twice after the two tabs meet: ' + JSON.stringify(mixed));
  assert.ok(mixed.indexOf('Fresh Two') < 0, 'the row the other tab removed is not brought back by this tab\'s undo: ' + JSON.stringify(mixed));
  assert.ok(mixed.indexOf('Watched One') >= 0 && mixed.indexOf('Watched Three') >= 0, 'and the rows this tab undid are back: ' + JSON.stringify(mixed));
  assert.deepEqual(mixedRows, mixed, 'the screen and the store agree: ' + JSON.stringify(mixedRows));
  await B.close();
});
