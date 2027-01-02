// GUARD-BUDGET: 70 s - measured 20 s alone on 2026-12-22, plus the reload, and opening the playlist box. Raised to 70 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// Round 13319 (w6): Pick many in a playlist, measured rather than assumed.
//
// The chip promises a pick bar and a tick box on every video in the open playlist while it is on, and that its own
// on/off choice survives a reload. The setting is off by default and no test presses the chip for that promise
// (round 10107 seeds the flag and drives the bar's Remove).
//
// What is driven: The playlist Mix holds three videos and is opened; the chip is pressed on and off, the pick bar and the tick boxes
// counted either side, then the page is reloaded with the chip left on and the playlist opened again.
// Run: NODE_PATH=/tmp/vp6/node_modules node tests/round13255-pick-many-on-a-playlist-marks-rows.browser.cjs
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  await c.addInitScript(() => {
    if (location.hostname !== 'localhost') return;
    try {
      localStorage.setItem('vp-tour.v1', '1');
      if (!localStorage.getItem('vp-prefs.v1')) localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      if (!localStorage.getItem('vp-playlists.v1')) localStorage.setItem('vp-playlists.v1', JSON.stringify([
        { name: 'Mix', items: [{ id: 'aaaaaaaaaaa', title: 'One' }, { id: 'bbbbbbbbbbb', title: 'Two' }, { id: 'ccccccccccc', title: 'Three' }] },
      ]));
      if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({ qcur: null, queue: [], favs: [], hist: [], later: [] }));
    } catch (e) {}
  });
  await boot();
  await p.waitForTimeout(800);
  const openBox = async () => {
    await p.evaluate(() => {
      const el = document.getElementById('library'); if (el && 'open' in el) el.open = true;
      const b = Array.prototype.slice.call(document.querySelectorAll('#plList button'))
        .filter(x => /Show the videos in this playlist: Mix/.test(x.getAttribute('aria-label') || ''))[0];
      if (b) b.click();
    });
    await p.waitForFunction(() => document.getElementById('plPickBtn333') && document.querySelectorAll('#plList .plv-box .plv-row[data-vid]').length > 0, null, { timeout: 8000 });
    await p.waitForTimeout(700);
  };
  await openBox();

  const chip = p.locator('#plPickBtn333');
  const bar = p.locator('#plManyBar333');
  const boxes = () => p.locator('#plList .pl-pick-box333');
  await chip.waitFor({ timeout: 10000 });
  assert.equal(await chip.getAttribute('aria-pressed'), 'false', 'the chip does not start off');
  assert.equal(await bar.isHidden(), true, 'the pick bar is on screen with the chip off');
  assert.equal(await boxes().count(), 0, 'a row carries a tick box with the chip off');
  assert.equal(await p.locator('#plList .plv-box .plv-row[data-vid]').count(), 3, 'The playlist does not hold the 3 seeded rows');

  await chip.click();
  await p.waitForTimeout(500);
  assert.equal(await chip.getAttribute('aria-pressed'), 'true', 'the chip did not turn on');
  assert.equal(await bar.isHidden(), false, 'the chip is on and the pick bar is still hidden');
  assert.equal(await boxes().count(), 3, 'the chip is on and a row has no tick box');

  await chip.click();
  await p.waitForTimeout(500);
  assert.equal(await chip.getAttribute('aria-pressed'), 'false', 'the chip did not turn off');
  assert.equal(await bar.isHidden(), true, 'the chip is off and the pick bar is still on screen');
  assert.equal(await boxes().count(), 0, 'the chip is off and a row still carries a tick box');

  await chip.click();
  await p.waitForTimeout(400);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1400);
  await openBox();
  assert.equal(await p.locator('#plPickBtn333').getAttribute('aria-pressed'), 'true', 'the chip did not survive the reload');
  assert.equal(await p.locator('#plList .pl-pick-box333').count(), 3, 'after the reload the tick boxes are gone again');

  console.log('Round 13319: Pick many marks every playlist video and survives a reload');
});
