// GUARD-BUDGET: 75 s - measured 20.9 s alone on 2026-12-22. It waits for a five second paint tick and then for the goal to be turned off, so the 30 s default left no room for a parallel sweep. Raised to 75 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// Round 13233 (w6): the daily goal ring, measured rather than assumed.
//
// The chip promises a ring on the video that fills towards today's watch goal. It is off by default and no test in the tree
// named it. w19 measured the control clean; this is that measurement, with one fact the first attempt did not know: the ring
// is painted by a five-second tick, so nothing shows in the first second after the chip is pressed.
//
// What is driven: a 15 minute goal and the chip are set before the page boots, a video is played, and the ring is waited for.
// Then the goal is removed and the ring must stay away even with the chip on.
// Run: NODE_PATH=/tmp/vp6/node_modules node tests/round13233-the-goal-ring-needs-a-goal-and-the-chip.browser.cjs
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  const fake = require('./fake-player-iframe.cjs');
  const play = require('./play-link.cjs');
  await c.addInitScript(() => {
    if (location.hostname !== 'localhost') return;
    try {
      localStorage.setItem('vp-tour.v1', '1');
      const v = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      v.lang = v.lang || 'en'; v.langPick360 = true; v.lowFxHinted = true; v.goalMin = 15; v.goalRing = true;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(v));
    } catch (e) {}
  });
  await boot();
  await fake.install(p);
  await play.playLink(p);

  const ring = p.locator('#vpGoalRing');
  // the ring is painted on a five-second tick, so the wait is the measurement, not a sleep
  await p.waitForFunction(() => { const el = document.getElementById('vpGoalRing'); return el && el.hidden === false; }, null, { timeout: 12000 });
  assert.equal(await ring.isHidden(), false, 'the ring never appeared with a 15 minute goal, a playing video and the chip on');
  assert.equal(await p.locator('#goalRingBtn').getAttribute('aria-pressed'), 'true', 'the chip does not read as on');

  // the other half, through the app's own goal chips: no goal, no ring, whatever the chip says
  const off = p.locator('#goalChips button').filter({ hasText: /^\s*off\s*$/i }).first();
  assert.equal(await off.count(), 1, 'the goal chips do not offer an off choice, so the no-goal half cannot be measured');
  await off.click();
  await p.waitForTimeout(6500);
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').goalMin), 0, 'premise: the goal was not turned off');
  assert.equal(await p.locator('#goalRingBtn').getAttribute('aria-pressed'), 'true', 'the chip is not on, so the no-goal half cannot be measured');
  assert.equal(await p.locator('#vpGoalRing').isHidden(), true, 'the ring is on screen with no goal set');

  console.log('Round 13233: the goal ring appears with a goal and the chip, and stays away without a goal');
});
