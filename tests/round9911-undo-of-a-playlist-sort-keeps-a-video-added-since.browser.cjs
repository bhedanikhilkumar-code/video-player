// Round 9911 (w18): the playlist sort's Undo put the whole item list back as it was when the sort ran, so a video added
// to that playlist from another tab between the sort and the undo was dropped - the toast said "Playlist restored" and
// the video was gone. Same class as 9910: an undo is a whole-object restore, and a whole-object restore loses a newer
// write unless it says what it does with one.
//
// Measured with two tabs: tab A sorted the playlist by rating, tab B added a third video to it, and A's Undo left the
// two original items in their old order with the third missing.
//
// The fix restores the order the sort replaced and keeps what arrived since: items the snapshot knew come back in the
// snapshot's order, items added after it follow in the order the store has them, and an item the other tab removed
// stays removed because it is no longer in the store.
//
// Mutation check: put `pl.items = snapPS` back and the third video disappears again.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ favs: [], later: [], hist: [], queue: [] }));
    localStorage.setItem('vp-rate.v1', JSON.stringify({ aaaaaaaaaa1: 5, bbbbbbbbbbb: 2 }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{
      name: 'Mix', items: [{ id: 'bbbbbbbbbbb', title: 'B' }, { id: 'aaaaaaaaaa1', title: 'A' }]
    }]));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);

  const B = await c.newPage();
  B.on('pageerror', () => {});
  await B.goto(origin + '/?cb=9911', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(900);

  const ids = (pg) => pg.evaluate(() => {
    try {
      const a = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]');
      const pl = a.find((x) => x && x.name === 'Mix');
      return pl ? pl.items.map((i) => i.id) : null;
    } catch (e) { return 'ERR'; }
  });

  assert.deepEqual(await ids(p), ['bbbbbbbbbbb', 'aaaaaaaaaa1'], 'the playlist starts in its own order');

  const clicked = await p.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => /^By rating$/.test(x.textContent.trim()));
    if (!b) return false;
    b.click();
    return true;
  });
  assert.ok(clicked, 'the By rating chip is on the playlist card');
  await p.waitForTimeout(800);
  assert.deepEqual(await ids(p), ['aaaaaaaaaa1', 'bbbbbbbbbbb'], 'the sort put the five-star video first');
  assert.ok(await p.evaluate(() => !!document.querySelector('.vp-undo')), 'and its Undo is on screen');

  await B.evaluate(() => {
    const a = JSON.parse(localStorage.getItem('vp-playlists.v1'));
    a.find((x) => x.name === 'Mix').items.push({ id: 'ccccccccccc', title: 'C' });
    localStorage.setItem('vp-playlists.v1', JSON.stringify(a));
  });
  await p.waitForTimeout(800);
  assert.deepEqual(await ids(B), ['aaaaaaaaaa1', 'bbbbbbbbbbb', 'ccccccccccc'], 'the other tab added the third video');

  await p.evaluate(() => { const b = document.querySelector('.vp-undo'); if (b) b.click(); });
  await p.waitForTimeout(900);

  const after = await ids(p);
  assert.deepEqual(after.slice(0, 2), ['bbbbbbbbbbb', 'aaaaaaaaaa1'],
    'the undo puts the order back: ' + JSON.stringify(after));
  assert.ok(after.indexOf('ccccccccccc') !== -1,
    'and the video added from the other tab is still in the playlist: ' + JSON.stringify(after));

  await B.close();
  console.log('PASS undoing a playlist sort restores the order and keeps a video added since');
}).catch((e) => { console.error(e); process.exitCode = 1; });
