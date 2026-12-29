// GUARD-BUDGET: 60 s - measured 16 s alone on 2026-12-22, plus the reload. Raised to 60 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// Round 13254 (w6): Pick many in Continue watching, measured rather than assumed.
//
// The chip promises a pick bar and a tick box on every row while it is on, and that its own on/off choice survives a
// reload. The setting is off by default and no test presses it for its own promise (round 12476 presses it only to reach
// the card's Remove).
//
// What is driven: Continue watching holds two rows; the chip is pressed on and off, the pick bar and the tick boxes
// counted either side, then the page is reloaded with the chip left on.
// Run: NODE_PATH=/tmp/vp6/node_modules node tests/round13254-pick-many-on-continue-watching-marks-rows.browser.cjs
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  await c.addInitScript(() => {
    if (location.hostname !== 'localhost') return;
    try {
      const now = Date.now();
      localStorage.setItem('vp-tour.v1', '1');
      if (!localStorage.getItem('vp-prefs.v1')) localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({
        qcur: null, queue: [], favs: [], playlists: [], later: [],
        hist: [
          { id: 'aaaaaaaaaa1', title: 'Half watched one', ts: now - 60000, t: 120, dur: 600 },
          { id: 'aaaaaaaaaa2', title: 'Half watched two', ts: now - 120000, t: 90, dur: 600 },
        ],
      }));
      if (!localStorage.getItem('vp-resume.v1')) localStorage.setItem('vp-resume.v1', JSON.stringify({ id: 'aaaaaaaaaa1', t: 120, title: 'Half watched one' }));
    } catch (e) {}
  });
  await boot();
  await p.waitForTimeout(1400);

  const chip = p.locator('#contManyBtn333');
  const bar = p.locator('#contManyBar333');
  const boxes = () => p.locator('#continueList .q-pick-box');
  await chip.waitFor({ timeout: 10000 });
  assert.equal(await chip.getAttribute('aria-pressed'), 'false', 'the chip does not start off');
  assert.equal(await bar.isHidden(), true, 'the pick bar is on screen with the chip off');
  assert.equal(await boxes().count(), 0, 'a row carries a tick box with the chip off');
  assert.equal(await p.locator('#continueList li').count(), 2, 'Continue watching does not hold the two seeded rows');

  await chip.click();
  await p.waitForTimeout(500);
  assert.equal(await chip.getAttribute('aria-pressed'), 'true', 'the chip did not turn on');
  assert.equal(await bar.isHidden(), false, 'the chip is on and the pick bar is still hidden');
  assert.equal(await boxes().count(), 2, 'the chip is on and a Continue row has no tick box');

  await chip.click();
  await p.waitForTimeout(500);
  assert.equal(await chip.getAttribute('aria-pressed'), 'false', 'the chip did not turn off');
  assert.equal(await bar.isHidden(), true, 'the chip is off and the pick bar is still on screen');
  assert.equal(await boxes().count(), 0, 'the chip is off and a row still carries a tick box');

  await chip.click();
  await p.waitForTimeout(400);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1600);
  assert.equal(await p.locator('#contManyBtn333').getAttribute('aria-pressed'), 'true', 'the chip did not survive the reload');
  assert.equal(await p.locator('#continueList .q-pick-box').count(), 2, 'after the reload the tick boxes are gone again');

  console.log('Round 13254: Pick many marks every Continue row and survives a reload');
});
