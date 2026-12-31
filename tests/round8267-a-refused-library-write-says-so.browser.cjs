// Round 8267: the two library toggles told a person the video was saved whether or not the write landed. On a device
// that refuses the library write the note said "Added to favourites" or "Saved to Watch later", and the chip said
// "In favourites" or "In watch later" - the same claim twice, and neither was there at the next open. The queue add
// paths, the watch-later clear and the history removal already let the write's result decide their words; these two
// did not. This test refuses the library write, taps each chip, and then re-opens the app to prove neither list holds
// the video - so it cannot pass on a device where the write quietly succeeded.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const ID = 'aaaaaaaaaaa';
  const openVideo = async () => {
    await p.locator('#linkInput').fill('https://www.youtube.com/watch?v=' + ID);
    await p.locator('#loadBtn').click();
    await p.locator('#controls').waitFor({ state: 'visible' });
    await p.waitForTimeout(400);
  };
  const read = (id) => p.evaluate((q) => {
    let lib = {};
    try { lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}') || {}; } catch (e) { lib = {}; }
    const el = document.getElementById(q);
    return {
      note: (document.getElementById('vpToast') || {}).textContent || '',
      chip: el ? el.textContent : '(no #' + q + ')',
      favs: (lib.favs || []).map((x) => x && x.id),
      later: (lib.later || []).map((x) => x && x.id)
    };
  }, id);

  await boot();
  await openVideo();

  // a device that refuses the library write, as a full one does
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-library.v1') throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
  });

  await p.evaluate(() => { const b = document.getElementById('favBtn'); if (b) b.click(); });
  await p.waitForTimeout(300);
  const fav = await read('favBtn');
  assert.ok(fav.favs.indexOf(ID) < 0, 'the favourites write really was refused, so nothing is stored: ' + JSON.stringify(fav));
  assert.doesNotMatch(fav.note, /Added to favourites/, 'the note does not claim it was added: ' + JSON.stringify(fav));
  assert.match(fav.note, /Could not save/, 'and it says the save did not land: ' + JSON.stringify(fav));
  assert.match(fav.chip, /Add to favourites/, 'the chip still reads Add to favourites: ' + JSON.stringify(fav));

  await p.evaluate(() => { const b = document.getElementById('laterBtn'); if (b) b.click(); });
  await p.waitForTimeout(300);
  const lat = await read('laterBtn');
  assert.ok(lat.later.indexOf(ID) < 0, 'the watch-later write really was refused, so nothing is stored: ' + JSON.stringify(lat));
  assert.doesNotMatch(lat.note, /Saved to Watch later/, 'the note does not claim it was saved: ' + JSON.stringify(lat));
  assert.match(lat.note, /Could not save/, 'and it says the save did not land: ' + JSON.stringify(lat));
  assert.match(lat.chip, /Watch later/, 'the chip still reads Watch later: ' + JSON.stringify(lat));
  assert.doesNotMatch(lat.chip, /In watch later/, 'and not the saved state: ' + JSON.stringify(lat));

  // a fresh open, with real storage again: neither list may hold the video
  await boot();
  await openVideo();
  const after = await read('favBtn');
  const afterLater = await read('laterBtn');
  assert.match(after.chip, /Add to favourites/, 'after a fresh open the favourites chip reads Add to favourites: ' + JSON.stringify(after));
  assert.match(afterLater.chip, /Watch later/, 'and the watch-later chip reads Watch later: ' + JSON.stringify(afterLater));
  assert.doesNotMatch(afterLater.chip, /In watch later/, 'and not the saved state: ' + JSON.stringify(afterLater));
  assert.ok(after.favs.indexOf(ID) < 0, 'the library does not hold it as a favourite: ' + JSON.stringify(after));
  assert.ok(afterLater.later.indexOf(ID) < 0, 'and does not hold it for later: ' + JSON.stringify(afterLater));

  assert.deepEqual(errors, []);
  console.log('PASS a refused favourite or watch-later write says so, leaves its chip alone, and stays gone after a fresh open');
}).catch(e => { console.error(e); process.exitCode = 1; });
