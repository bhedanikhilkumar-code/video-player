// Run: node tests/round10148-five-playlist-undos-read-their-write.browser.cjs
// Round 10148: five Undos on the playlist card's More menu put the list back, saved, and never read the write - Remove watched,
// Remove duplicates, Reverse order, Shuffle order and Sort A-Z. A device that refused the save showed the restored list on the page
// while the store kept the old one, and the toast had already promised "Playlist restored". Each site is driven through its own menu
// item and asserted under its own name.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = async () => p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Mix', items: [
      { id: 'aaaaaaaaaaa', title: 'Zeta' }, { id: 'bbbbbbbbbbb', title: 'Alpha' },
      { id: 'bbbbbbbbbbb', title: 'Alpha' }, { id: 'ccccccccccc', title: 'Mike' }
    ] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [{ id: 'bbbbbbbbbbb', title: 'Alpha', done: true, t: 0, dur: 0 }] }));
  });
  await seed();
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const stored = () => p.evaluate(() => { try { const a = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]'); return (a[0] && a[0].items || []).map(x => x.id + '|' + (x.title || '')); } catch (e) { return ['unreadable']; } });
  const rows = () => p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('#plList .plv-box .plv-row[data-vid]')).map(r => r.getAttribute('data-vid')));
  // Round 16147 (lane w27): the refusal is read on the line the app writes it to - the playlist card's own #plMsg -
  // not from the whole page, which answers "is this string anywhere" and cannot say which line spoke. Measured on
  // the base: #plMsg and #vpToast both carry "Could not save: browser storage is full or blocked...", so the page
  // read could be satisfied by a toast while the card's own line said nothing.
  const said = () => p.evaluate(() => ((document.getElementById('plMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  const openMenu = async () => {
    await p.evaluate(() => {
      const b = Array.prototype.slice.call(document.querySelectorAll('#plList button'))
        .filter(x => /^More actions: Mix$/.test((x.getAttribute('aria-label') || '').trim()))[0];
      if (b) b.click();
    });
    await p.waitForTimeout(400);
  };
  const runItem = async (label) => {
    await openMenu();
    // Round (w2, guard hygiene): the item was looked for among every button in the document, and the file panel's own
    // "Sort A to Z" chip comes first in document order - measured: the press answered "Choose files first, then sort
    // them." and the playlist never moved. The playlist's menu item is the one inside the playlist card.
    const clicked = await p.evaluate((l) => {
      const b = Array.prototype.slice.call(document.querySelectorAll('#plList button')).filter(x => (x.textContent || '').trim() === l)[0];
      if (!b) return 'missing';
      b.click(); return 'clicked';
    }, label);
    assert.equal(clicked, 'clicked', 'the menu item "' + label + '" is there to click');
    await p.waitForTimeout(700);
  };
  const undo = async () => { await p.evaluate(() => { const b = document.querySelector('.vp-undo'); if (b) b.click(); }); await p.waitForTimeout(700); };
  const refuseWrites = () => p.evaluate(() => {
    if (!window.__setItem10148) window.__setItem10148 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-playlists.v1') throw new Error('QuotaExceededError'); return window.__setItem10148.call(this, k, v); };
  });
  const allowWrites = () => p.evaluate(() => { if (window.__setItem10148) Storage.prototype.setItem = window.__setItem10148; });
  const openBox = async () => {
    await p.evaluate(() => {
      const b = Array.prototype.slice.call(document.querySelectorAll('#plList button'))
        .filter(x => (x.getAttribute('aria-label') || '').indexOf('Show the videos in this playlist: Mix') >= 0)[0];
      if (b) b.click();
    });
    await p.waitForTimeout(1100);
  };

  // Each site: run it with room and undo (the store must come back), then run it with the store refusing and undo (the store must
  // keep the operation and the page must not show the restore).
  for (const label of ['Reverse order', 'Shuffle order', 'Sort A to Z', 'Remove duplicates', 'Remove watched']) {
    await allowWrites();
    const before = await stored();
    await runItem(label);
    const after = await stored();
    assert.notDeepEqual(after, before, label + ': the action changes the list while the device has room (' + JSON.stringify(after) + ')');
    await undo();
    assert.deepEqual(await stored(), before, label + ': with room its Undo puts the list back (' + JSON.stringify(await stored()) + ')');

    await runItem(label);
    const afterRefused = await stored();
    assert.notDeepEqual(afterRefused, before, label + ': the action lands again before the refused Undo (' + JSON.stringify(afterRefused) + ')');
    await refuseWrites();
    await undo();
    assert.deepEqual(await stored(), afterRefused, label + ': a refused Undo leaves the store where the action left it (' + JSON.stringify(await stored()) + ')');
    assert.match(await said(), /Could not save/, label + ': and the refusal is named');
    await openBox();
    const shown = await rows();
    const storedIds = (await stored()).map(x => x.split('|')[0]);
    assert.deepEqual(shown, storedIds, label + ': and the box shows the rows, in the order, the store holds (' + JSON.stringify(shown) + ' vs ' + JSON.stringify(storedIds) + ')');
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325);
  }

  assert.deepEqual(errors, []);
  console.log('PASS five playlist Undos read their write: each keeps the store where the action left it when the restore is refused');
}).catch(e => { console.error(e); process.exitCode = 1; });
