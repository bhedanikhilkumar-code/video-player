// Round 13198 (w6): the "Only rated" chip on Watch later, measured rather than assumed.
//
// The chip promises to keep only the Watch later videos that carry a star rating. The setting is off by default and no test
// in the tree named it. w19 measured the control clean; this is that measurement.
//
// What is driven: Watch later holds one rated video and two unrated; the chip is pressed on and off and the rows counted,
// then the page is reloaded with the chip left on.
// Run: NODE_PATH=/tmp/vp6/node_modules node tests/round13198-only-rated-watch-later-keeps-the-starred-rows.browser.cjs
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  await c.addInitScript(() => {
    if (location.hostname !== 'localhost') return;
    try {
      localStorage.setItem('vp-tour.v1', '1');
      if (!localStorage.getItem('vp-prefs.v1')) localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      if (!localStorage.getItem('vp-rate.v1')) localStorage.setItem('vp-rate.v1', JSON.stringify({ dQw4w9WgXcQ: 3 }));
      if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({
        qcur: null, queue: [], favs: [], playlists: [], hist: [],
        later: [
          { id: 'dQw4w9WgXcQ', title: 'Starred saved one' },
          { id: 'oHg5SJYRHA0', title: 'Plain saved one' },
          { id: 'aaaaaaaaaaa', title: 'Plain saved two' },
        ],
      }));
    } catch (e) {}
  });
  await boot();

  const rows = () => p.locator('#laterList li');
  await p.evaluate(() => { const el = document.getElementById('library'); if (el && 'open' in el) el.open = true; });
  await p.waitForTimeout(500);

  const chip = p.locator('#laterRatedBtn333');
  await chip.waitFor({ timeout: 10000 });
  assert.equal(await chip.getAttribute('aria-pressed'), 'false', 'the chip does not start off');
  assert.equal(await rows().count(), 3, 'Watch later does not show all three with the chip off');

  await chip.click();
  await p.waitForTimeout(400);
  assert.equal(await chip.getAttribute('aria-pressed'), 'true', 'the chip did not turn on');
  assert.equal(await rows().count(), 1, 'the chip is on and an unrated saved video is still listed');
  const left = (await rows().first().evaluate((el) => el.textContent || '')).replace(/\s+/g, ' ');
  assert.match(left, /Starred saved one/, 'the row left is not the starred one: ' + left);

  await chip.click();
  await p.waitForTimeout(400);
  assert.equal(await rows().count(), 3, 'the chip is off and a saved video is still hidden');

  await chip.click();
  await p.waitForTimeout(300);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const el = document.getElementById('library'); if (el && 'open' in el) el.open = true; });
  await p.waitForTimeout(500);
  assert.equal(await p.locator('#laterRatedBtn333').getAttribute('aria-pressed'), 'true', 'the chip did not survive the reload');
  assert.equal(await rows().count(), 1, 'after the reload an unrated saved video is listed again');

  console.log('Round 13198: Only rated Watch later keeps the starred row and survives a reload');
});
