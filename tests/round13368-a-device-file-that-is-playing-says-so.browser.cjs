// GUARD-BUDGET: 75 s - measured 21 s alone on 2026-12-22, and it waits for the fixture, one Space to play and one to pause. Raised to 75 s on 2026-12-27 (Round 14791, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// Failing-first: without the listener the guard stops at "the file is playing and the page still does not say so".
// Round 13368 (w6): a device file that is playing is playing.
//
// The html class vp-playing is what half the ambient effects read - speed streaks, settle, slow-mo drift, whip pan, quality shine -
// and it was toggled in exactly one place, the library player's own state, so a file opened from the device never set it. Round
// 13342 armed the listeners for a file; this is the other half. The guard plays a file with Space (the library play button is
// disabled for a file, so a press there dispatches nothing at all) and asserts the class, then pauses and asserts it is gone.
const assert = require('node:assert/strict');
const video = require('./round548-video-fixture.cjs');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(video());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.waitForTimeout(700);
  const look = () => p.evaluate(() => ({ playing: document.documentElement.classList.contains('vp-playing'), paused: lpVideo.paused }));
  await p.evaluate(() => document.getElementById('frameBox').scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(500);
  let s = await look();
  assert.equal(s.playing, false, 'the page claims a video is playing before anything has started');

  await p.keyboard.press('Space');
  await p.waitForTimeout(900);
  s = await look();
  assert.equal(s.paused, false, 'Space did not start the file, so the class cannot be measured');
  assert.equal(s.playing, true, 'the file is playing and the page still does not say so');

  await p.keyboard.press('Space');
  await p.waitForTimeout(900);
  s = await look();
  assert.equal(s.paused, true, 'Space did not pause the file');
  assert.equal(s.playing, false, 'the file is paused and the page still says it is playing');
  console.log('a device file that is playing says so, and a paused one stops saying it');
});
