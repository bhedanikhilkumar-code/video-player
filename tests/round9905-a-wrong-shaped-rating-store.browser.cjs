// Round 9905 (worker 18): a rating store that is not a map took every rating and kept none.
//
// vp-rate.v1 is a map of video id to 1-5. Five places read it with `JSON.parse(...) || {}`, which defaults a *missing*
// store, not one holding something else. When the store held a number, `m[id] = n` assigned a property to a primitive,
// which this script does not throw on: nothing was written, the store stayed "5", and the person's tap was gone with no
// error. When it held a list, the property was written onto the array and JSON.stringify dropped it, so the rating was
// lost the same silent way. Nothing of the old value can be kept - a number carries no video ids - so the store is
// repaired to an empty map and the person gets a working tap back, which is the truth of the situation.
//
// This guard drives the real path a person takes (the Rate backlog card, the only surface that rates an unrated row),
// twice: once with "5" in the store and once with "[3,4]". It reads the stored bytes, the badge the row then shows and
// the backlog counter, so a store that only looks repaired does not pass.
//
// Mutation check: put back `JSON.parse(localStorage.getItem("vp-rate.v1") || "{}") || {}` in the backlog card's rate()
// and the first assertion goes red - the store is still "5" after the tap.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const ID = 'aaaaaaaaaa1';
  const seed = async (raw) => {
    await p.evaluate((v) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({
        favs: [{ id: 'aaaaaaaaaa1', title: 'Unrated fav', t: 100, done: false }],
        later: [], hist: [], queue: []
      }));
      localStorage.setItem('vp-rate.v1', v);
    }, raw);
    await boot();
    await p.waitForTimeout(400);
  };
  const rawStore = () => p.evaluate(() => localStorage.getItem('vp-rate.v1'));
  const badge = () => p.evaluate(() => {
    const b = document.querySelector('.rate-badge');
    return b ? b.textContent.trim() : null;
  });
  const backlogCount = () => p.evaluate(() => {
    const card = document.getElementById('rateBacklogCard');
    if (!card) return null;
    if (!card.open) card.open = true;
    return (document.getElementById('rbCount') || {}).textContent || '';
  });
  const tapThree = async () => {
    await p.evaluate(() => {
      const card = document.getElementById('rateBacklogCard');
      if (!card.open) card.open = true;
      card.querySelectorAll('#rbList button')[2].click();
    });
    await p.waitForTimeout(400);
  };

  for (const wrong of ['5', '[3,4]']) {
    await seed(wrong);
    assert.equal(await rawStore(), wrong, 'the store starts wrong-shaped: ' + (await rawStore()));
    assert.equal(await badge(), null, 'and the row shows no rating, which is why a tap has to be offered again');

    await tapThree();

    const raw = await rawStore();
    let parsed = null;
    try { parsed = JSON.parse(raw); } catch (e) {}
    assert.ok(parsed && typeof parsed === 'object' && !Array.isArray(parsed),
      'store ' + JSON.stringify(wrong) + ': the store is a map after the tap, not the ' + (Array.isArray(parsed) ? 'list' : typeof parsed) + ' it held (' + JSON.stringify(raw) + ')');
    assert.equal(parsed[ID], 3, 'store ' + JSON.stringify(wrong) + ': the three-star tap is in it under the video id: ' + JSON.stringify(raw));
    assert.equal(await badge(), '★ 3', 'store ' + JSON.stringify(wrong) + ': and the row shows the rating that was just given');
    assert.match(await backlogCount(), /1\/1/, 'store ' + JSON.stringify(wrong) + ': the backlog counts it as rated');
  }

  assert.deepEqual(errors, []);
  console.log('PASS a rating store holding a number or a list is repaired to a map and the next tap is kept');
}).catch((e) => { console.error(e); process.exitCode = 1; });
