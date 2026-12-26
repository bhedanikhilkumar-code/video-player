// GUARD-BUDGET: 70 s - measured 19.7 s alone on 2026-12-22, plus the reload; the 30 s default leaves no room for a parallel sweep. Raised to 70 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// Round 13251 (w6): the "Hide shorts" chip on Favourites, measured rather than assumed.
//
// The chip promises to leave out the saved videos that are a minute long or less. The setting is off by default and no test in
// the tree named it. w19 measured the control clean; this is that measurement.
//
// What is driven: Favourites holds one 30-second clip and one 400-second video, both with their lengths known. The chip is
// pressed on and off and the rows are counted, then the page is reloaded with the chip left on.
// Run: NODE_PATH=/tmp/vp6/node_modules node tests/round13251-hide-shorts-leaves-the-clip-out-of-favourites.browser.cjs
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  await c.addInitScript(() => {
    if (location.hostname !== 'localhost') return;
    try {
      localStorage.setItem('vp-tour.v1', '1');
      if (!localStorage.getItem('vp-prefs.v1')) localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({
        qcur: null, queue: [], later: [], playlists: [],
        favs: [
          { id: 'dQw4w9WgXcQ', title: 'Short clip', dur: 30 },
          { id: 'oHg5SJYRHA0', title: 'Long lecture', dur: 400 },
        ],
        hist: [
          { id: 'dQw4w9WgXcQ', title: 'Short clip', t: 10, dur: 30 },
          { id: 'oHg5SJYRHA0', title: 'Long lecture', t: 10, dur: 400 },
        ],
      }));
    } catch (e) {}
  });
  await boot();

  const rows = () => p.locator('#favList li');
  await p.evaluate(() => { const el = document.getElementById('library'); if (el && 'open' in el) el.open = true; });
  await p.waitForTimeout(500);

  const chip = p.locator('#favShortsBtn');
  await chip.waitFor({ timeout: 10000 });
  assert.equal(await chip.getAttribute('aria-pressed'), 'false', 'the chip does not start off');
  assert.equal(await rows().count(), 2, 'Favourites does not show both videos with the chip off');

  await chip.click();
  await p.waitForTimeout(400);
  assert.equal(await chip.getAttribute('aria-pressed'), 'true', 'the chip did not turn on');
  assert.equal(await rows().count(), 1, 'the chip is on and the 30 second clip is still listed');
  const left = (await rows().first().evaluate((el) => el.textContent || '')).replace(/\s+/g, ' ');
  assert.match(left, /Long lecture/, 'the row left is not the long one: ' + left);

  await chip.click();
  await p.waitForTimeout(400);
  assert.equal(await rows().count(), 2, 'the chip is off and a video is still hidden');

  await chip.click();
  await p.waitForTimeout(300);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const el = document.getElementById('library'); if (el && 'open' in el) el.open = true; });
  await p.waitForTimeout(500);
  assert.equal(await p.locator('#favShortsBtn').getAttribute('aria-pressed'), 'true', 'the chip did not survive the reload');
  assert.equal(await rows().count(), 1, 'after the reload the clip is listed again');

  console.log('Round 13251: Hide shorts leaves the 30 second clip out of Favourites and survives a reload');
});
