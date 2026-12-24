// Run: node tests/round12671-a-refused-split-leaves-one-playlist.browser.cjs
// Round 12671 (playlists lane): Split writes two playlists and reads the write, but a refusal only returned - so the card
// listed a second playlist the device never took, and the source list looked trimmed, until the next open put it back.
// Round 10002 gave the Videos box the rule that a refused write leaves every list as the store holds it, and round 10151
// held the same rule on the Undo; this is the chip's own press.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = async () => {
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-playlists.v1', JSON.stringify([
        { name: 'Mix', items: [{ id: 'aaaaaaaaaaa', title: 'Zeta' }, { id: 'bbbbbbbbbbb', title: 'Alpha' }, { id: 'ccccccccccc', title: 'Mike' }] },
        { name: 'Other', items: [{ id: 'ddddddddddd', title: 'Delta' }] }
      ]));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    });
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(300);
  };
  await seed();
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);

  const storeNames = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]') || []).map((x) => x.name));
  const storeRows = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]') || []).map((x) => x.name + '=' + x.items.map((y) => y.id).join(',')));
  const cardNames = () => p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('#plList button'))
    .map((b) => (b.getAttribute('aria-label') || '').trim()).filter((l) => /^Delete: /.test(l)).map((l) => l.replace(/^Delete: /, '')));
  const cardCounts = () => p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('#plList .pl-item'))
    .map((li) => ((li.querySelector('.pl-name') || {}).textContent || '') + '=' + ((li.querySelector('.pl-count') || {}).textContent || '')));
  const msg = () => p.evaluate(() => (document.getElementById('plMsg') || {}).textContent || '');
  const split = async (keep) => {
    await p.evaluate(() => {
      const b = Array.prototype.slice.call(document.querySelectorAll('#plList button'))
        .filter((x) => (x.getAttribute('aria-label') || '').trim() === 'More actions: Mix')[0];
      if (b) b.click();
    });
    await p.waitForTimeout(400);
    await p.evaluate(() => {
      const b = Array.prototype.slice.call(document.querySelectorAll('button')).filter((x) => (x.textContent || '').trim() === 'Split')[0];
      if (b) b.click();
    });
    await p.waitForSelector('#vpAskBg .vp-ask-in', { timeout: 5000 });
    await p.fill('#vpAskBg .vp-ask-in', String(keep));
    await p.evaluate(() => {
      const b = Array.prototype.slice.call(document.querySelectorAll('#vpAskBg .vp-ask-row .chip')).filter((x) => /^Save$/i.test((x.textContent || '').trim()))[0];
      if (b) b.click();
    });
    await p.waitForTimeout(900);
  };
  const refuseWrites = () => p.evaluate(() => {
    if (!window.__setItemSplit) window.__setItemSplit = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-playlists.v1') throw new Error('QuotaExceededError'); return window.__setItemSplit.call(this, k, v); };
  });
  const allowWrites = () => p.evaluate(() => { if (window.__setItemSplit) Storage.prototype.setItem = window.__setItemSplit; });

  // the device refuses the playlist write, then Split is pressed
  await refuseWrites();
  await split(2);
  assert.match(await msg(), /Could not save/, 'the card says the device refused the write: ' + JSON.stringify(await msg()));
  assert.deepEqual(await storeNames(), ['Mix', 'Other'], 'the store still holds the two playlists it had');
  assert.deepEqual(await cardNames(), await storeNames(),
    'the card lists the playlists the store holds, not the one the device refused: ' + JSON.stringify(await cardNames()));
  assert.deepEqual(await cardCounts(), ['Mix=3 videos', 'Other=1 video'],
    'and the source playlist still shows its three videos: ' + JSON.stringify(await cardCounts()));

  // with the store working the same press really splits, so the guard refuses the refusal and not the chip
  await allowWrites();
  await split(2);
  const names = await storeNames();
  assert.deepEqual(names, ['Mix', 'Mix part 2', 'Other'], 'with room the split lands: ' + JSON.stringify(names));
  assert.deepEqual(await cardNames(), names, 'and the card lists it: ' + JSON.stringify(await cardNames()));
  assert.deepEqual((await storeRows()).filter((x) => /^Mix=/.test(x)), ['Mix=aaaaaaaaaaa,bbbbbbbbbbb'], 'the first part keeps the two it was asked for');
  assert.deepEqual(errors, []);
  console.log('PASS a refused split leaves one playlist');
}).catch(error => { console.error(error); process.exitCode = 1; });
