// GUARD-BUDGET: 125 s - measured 35.4 s alone on 2026-12-22: it waits nine real seconds of pause, then four three second ticks after the page clock moves past the three minute gate. The 30 s default is shorter than the control itself takes. Raised to 125 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// Round 13233 (w6): the paused clock, measured rather than assumed.
//
// The chip promises a big clock over the video once it has stayed paused for a while, and "a while" is three minutes - the
// gate is `Date.now() - pclkSince >= 180000`, read on a three second tick. It is off by default and no test in the tree named
// it. w19 measured the control clean; this is that measurement, with the page clock moved forward rather than a three minute
// wait, the same way round 11253 measured it.
//
// What is driven: the chip is on before boot, a video is played and paused through the app's own button. The clock must stay
// away while the pause is young, appear once the page clock passes three minutes of it, and go away when playback resumes.
// Run: NODE_PATH=/tmp/vp6/node_modules node tests/round13233-the-paused-clock-waits-three-minutes.browser.cjs
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  const fake = require('./fake-player-iframe.cjs');
  const play = require('./play-link.cjs');
  await c.addInitScript(() => {
    if (location.hostname !== 'localhost') return;
    try {
      localStorage.setItem('vp-tour.v1', '1');
      const v = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      v.lang = v.lang || 'en'; v.langPick360 = true; v.lowFxHinted = true; v.pauseClock = true;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(v));
    } catch (e) {}
  });
  await boot();
  // the clock's tick resets the pause stamp whenever document.hidden is true, and a headless page can be hidden, so the
  // page is brought to the front and that is asserted before anything is measured
  await p.bringToFront();
  assert.equal(await p.evaluate(() => document.hidden), false, 'premise: the page is hidden, and a hidden page never counts a pause');
  await fake.install(p);
  await play.playLink(p);
  await p.waitForTimeout(800);
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').pauseClock), true, 'premise: the paused clock chip is not on');

  // Round 16270 (w12): the play button schedules no navigation - measured, a click on it logged no navigation request and no
  // frame navigation, and still spent 7.5 s in Playwright's post-click wait for one, which is the 8 s timeout w19
  // met on a slower box. The wait is off; the state this guard reads is asserted below either way.
  const shown = () => p.evaluate(() => { const el = document.getElementById('vpPauseClock'); return !!(el && el.classList.contains('show')); });
  await p.locator('#playBtn').click({ noWaitAfter: true });
  // three real seconds of pause per tick, the way round 11253 measured it: the gate reads the pause on a three second tick,
  // and the controls have to be on screen for that tick to count it at all
  await p.waitForTimeout(9000);
  assert.equal(await p.evaluate(() => document.getElementById('controls').hidden), false, 'premise: the controls are not on screen while paused');
  assert.equal(await shown(), false, 'the clock is on screen nine seconds into a pause, where the chip promises three minutes');

  // move the page clock forward past the three minute gate and let the next tick read it
  await p.evaluate(() => { const real = Date.now; const off = 200000; Date.now = function () { return real() + off; }; });
  for (let i = 0; i < 4 && !(await shown()); i++) { await p.mouse.move(200 + i, 200); await p.waitForTimeout(3000); }
  assert.equal(await shown(), true, 'the clock did not appear after more than three minutes of pause');

  // playing again takes it away
  await p.mouse.move(300, 300);
  await p.waitForTimeout(300);
  await p.locator('#playBtn').click({ noWaitAfter: true });
  await p.waitForTimeout(4500);
  assert.equal(await shown(), false, 'the clock stayed on screen after playback resumed');

  console.log('Round 13233: the paused clock waits its three minutes, appears then, and goes when playback resumes');
});
