// Round 16244 (w11): the rating row says the chosen rating, and only that star reports pressed.
//
// Measured on the base: after tapping 4 stars the store held {"dQw4w9WgXcQ":4} and the five chips read
// aria-pressed true,true,true,true,false - four toggle buttons pressed at once, with nothing saying which one is the
// rating. The gold fill is the row's own business; the pressed state is what a screen reader reads as the rating.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

const ID = 'dQw4w9WgXcQ';

test(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-rate.v1', JSON.stringify({}));
  });
  await boot();
  const fake = require('./fake-player-iframe.cjs');
  await fake.install(p);
  await p.evaluate((ID) => {
    document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=' + ID;
    document.getElementById('loadBtn').click();
  }, ID);
  for (let i = 0; i < 120; i++) {
    const hidden = await p.evaluate(() => { const c = document.getElementById('controls'); return c ? c.hidden : true; });
    if (!hidden) break;
    await p.waitForTimeout(500);
  }
  const frame = await fake.playerFrame(p);
  await frame.evaluate(() => reply({ event: 'onReady' }));
  await p.waitForTimeout(300);
  await frame.evaluate(() => reply({ event: 'onStateChange', info: 1 }));
  await p.waitForTimeout(600);

  const chips = () => p.evaluate(() => Array.from(document.querySelectorAll('.rate-star')).map((b) => ({
    label: b.getAttribute('aria-label'), pressed: b.getAttribute('aria-pressed'), on: b.classList.contains('on'),
  })));
  const tap = (n) => p.evaluate((n) => {
    const b = Array.from(document.querySelectorAll('.rate-star')).find((x) => x.getAttribute('aria-label') === n + ' stars');
    if (!b) return false;
    b.click();
    return true;
  }, n);
  const store = () => p.evaluate(() => localStorage.getItem('vp-rate.v1'));
  const rowLabel = () => p.evaluate(() => { const r = document.getElementById('rateRow'); return r ? (r.getAttribute('aria-label') || '') : '(no row)'; });

  const before = await chips();
  assert.equal(before.length, 5, 'the row has five stars: ' + JSON.stringify(before));
  assert.deepEqual(before.map((c) => c.pressed), ['false', 'false', 'false', 'false', 'false'], 'nothing is pressed before a rating: ' + JSON.stringify(before));
  assert.equal(await rowLabel(), 'Rate this video', 'with no rating the row says only what it is for: ' + await rowLabel());

  assert.ok(await tap(4), 'the 4-star chip is there');
  await p.waitForTimeout(500);
  assert.equal(await store(), JSON.stringify({ [ID]: 4 }), 'the rating is saved: ' + await store());
  const rated = await chips();
  assert.deepEqual(rated.map((c) => c.pressed), ['false', 'false', 'false', 'true', 'false'],
    'only the star that was chosen is pressed: ' + JSON.stringify(rated));
  assert.deepEqual(rated.map((c) => c.on), [true, true, true, true, false],
    'and the fill still covers the stars up to it: ' + JSON.stringify(rated));
  assert.equal(await rowLabel(), 'Rate this video - 4 stars', 'and the row itself names the rating: ' + await rowLabel());

  assert.ok(await tap(4), 'the same chip clears the rating');
  await p.waitForTimeout(500);
  assert.equal(await store(), '{}', 'the rating is gone: ' + await store());
  const cleared = await chips();
  assert.deepEqual(cleared.map((c) => c.pressed), ['false', 'false', 'false', 'false', 'false'], 'and no star is pressed: ' + JSON.stringify(cleared));
  assert.deepEqual(cleared.map((c) => c.on), [false, false, false, false, false], 'and the fill is gone too: ' + JSON.stringify(cleared));
  assert.equal(await rowLabel(), 'Rate this video', 'and the row is back to what it is for: ' + await rowLabel());
});
