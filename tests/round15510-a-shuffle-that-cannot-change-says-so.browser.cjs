// Run: node tests/round15510-a-shuffle-that-cannot-change-says-so.browser.cjs
// Round 15510 (lane w27): "Shuffle order" retried the shuffle up to five times when the dice landed on the order the
// playlist already had, and then saved the unchanged order and said "Playlist order shuffled" anyway. On a two-row
// playlist each try is a coin toss, so about one press in sixty left the list exactly as it was and the app claimed
// otherwise. Measured with the dice pinned (Math.random = 0.9), which is the same branch a person reaches by chance:
// before ['aaaaaaaaaaa','ccccccccccc'], after the same, toast "Playlist order shuffled: Mix - press Alt+Z to undo."
// The round makes the change real: when the dice have not moved anything, the first pair of different rows is swapped,
// and a playlist whose rows are all the same video says so instead of claiming a shuffle.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  // A person cannot pin the dice; this only makes the branch where the shuffle lands on its own order reachable on
  // every run instead of one press in sixty. It is an init script, so it survives the reloads boot() and the second
  // case make.
  await p.addInitScript(() => { Math.random = function () { return 0.9; }; });
  const seed = (items) => p.evaluate((items) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Mix', items }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  }, items);
  const stored = () => p.evaluate(() => {
    try { const a = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]'); return ((a[0] && a[0].items) || []).map((x) => x.id); }
    catch (e) { return ['unreadable']; }
  });
  const toast = () => p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  // The "cannot change" answer is the playlist card's own line (plSay writes #plMsg), the same line the card uses for
  // "A playlist needs at least two videos to shuffle."
  const cardLine = () => p.evaluate(() => ((document.getElementById('plMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  const shuffle = async () => {
    await p.evaluate(() => {
      const m = Array.prototype.slice.call(document.querySelectorAll('#plList button'))
        .filter((x) => /^More actions: Mix$/.test((x.getAttribute('aria-label') || '').trim()))[0];
      if (m) m.click();
    });
    await p.waitForTimeout(400);
    const clicked = await p.evaluate(() => {
      const b = Array.prototype.slice.call(document.querySelectorAll('#plList button')).filter((x) => (x.textContent || '').trim() === 'Shuffle order')[0];
      if (!b) return 'missing';
      b.click(); return 'clicked';
    });
    await p.waitForTimeout(900);
    return clicked;
  };

  // 1. Two different rows: the press must really change the order.
  await seed([{ id: 'aaaaaaaaaaa', title: 'Zeta' }, { id: 'ccccccccccc', title: 'Mike' }]);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(800);
  const before = await stored();
  assert.equal(await shuffle(), 'clicked', 'the Shuffle order item is there to click');
  const after = await stored();
  assert.notDeepEqual(after, before, 'the press changes the order even when the dice land on it: ' + JSON.stringify(after));
  assert.deepEqual(after.slice().sort(), before.slice().sort(), 'and it is the same two rows, not a new list: ' + JSON.stringify(after));
  assert.match(await toast(), /Playlist order shuffled/, 'and it still says it shuffled: ' + (await toast()));

  // 2. Rows that are all the same video: no other order exists, so it says that instead of claiming a shuffle.
  await seed([{ id: 'aaaaaaaaaaa', title: 'Zeta' }, { id: 'aaaaaaaaaaa', title: 'Zeta' }]);
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(800);
  const sameBefore = await stored();
  assert.equal(await shuffle(), 'clicked', 'the item is there on this list too');
  const sameAfter = await stored();
  assert.deepEqual(sameAfter, sameBefore, 'the order cannot change, and it does not pretend to: ' + JSON.stringify(sameAfter));
  assert.match(await cardLine(), /no other order to shuffle into/, 'and the card says why: ' + (await cardLine()));
  assert.doesNotMatch(await toast(), /Playlist order shuffled/, 'and nothing claims it shuffled: ' + (await toast()));

  assert.deepEqual(errors, []);
  console.log('PASS a shuffle that cannot change says so, and one that can always changes the order');
}).catch((e) => { console.error(e); process.exitCode = 1; });
