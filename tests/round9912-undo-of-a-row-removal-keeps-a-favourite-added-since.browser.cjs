// Round 9912 (w18): the row undos in the library put the whole list back as it was when the row was removed, so a
// favourite added from another tab between the removal and the undo was dropped - the toast said "Favourites
// restored" and the other tab's favourite was gone. Same class as 9910 (the rate store) and 9911 (a playlist sort):
// an undo is a whole-object restore, and a whole-object restore loses a newer write unless it says what it does with
// one. The shape recurs in this app: lib.favs = snapFv, lib.later = snapLat and lib.queue = snapQ are all this line.
//
// The other tab's add goes through the app's own path - the auto-favourite that follows a play count (round 338) - so
// this guard measures the undo alone and not also a tab that never adopted the removal.
//
// Mutation check: put `lib.favs = snapFv` back and the other tab's favourite disappears.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, autoFav338: 2 }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 5, videos: { bbbbbbbbbbb: { secs: 5, plays: 2 } }, days: {} }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      favs: [{ id: 'aaaaaaaaaa1', title: 'A fav', t: 100, done: false }],
      later: [], hist: [], queue: []
    }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);

  const B = await c.newPage();
  B.on('pageerror', () => {});
  await B.goto(origin + '/?cb=9912', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(900);

  const ids = (pg) => pg.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('vp-library.v1')).favs.map((f) => f.id); } catch (e) { return 'ERR'; }
  });

  assert.deepEqual(await ids(p), ['aaaaaaaaaa1'], 'the library starts with one favourite');

  const removed = await p.evaluate(() => {
    const row = document.querySelector('#favList li');
    if (!row) return false;
    const b = [...row.querySelectorAll('button')].find((x) => /Remove/.test(x.textContent) || /Remove/.test(x.getAttribute('aria-label') || ''));
    if (!b) return false;
    b.click();
    return true;
  });
  assert.ok(removed, 'the row offers Remove');
  await p.waitForTimeout(800);
  assert.deepEqual(await ids(p), [], 'the favourite is gone from the store');
  assert.ok(await p.evaluate(() => !!document.querySelector('.vp-undo')), 'and its Undo is on screen');

  const added = await B.evaluate(() => {
    if (typeof window.__vpAutoFav338 !== 'function') return 'no hook';
    window.__vpAutoFav338('bbbbbbbbbbb');
    return 'called';
  });
  assert.equal(added, 'called', 'the other tab can add a favourite: ' + added);
  await B.waitForTimeout(800);
  assert.deepEqual(await ids(B), ['bbbbbbbbbbb'], 'the other tab favourite is stored');

  await p.evaluate(() => { const b = document.querySelector('.vp-undo'); if (b) b.click(); });
  await p.waitForTimeout(900);

  const after = await ids(p);
  assert.ok(after.indexOf('aaaaaaaaaa1') !== -1, 'the undo puts the removed favourite back: ' + JSON.stringify(after));
  assert.ok(after.indexOf('bbbbbbbbbbb') !== -1,
    'and the favourite the other tab added is still there: ' + JSON.stringify(after));

  await B.close();
  console.log('PASS undoing a row removal keeps a favourite another tab added since (' + JSON.stringify(after) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });
