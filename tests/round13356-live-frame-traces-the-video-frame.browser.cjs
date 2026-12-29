// GUARD-BUDGET: 85 s - measured 24 s alone on 2026-12-22, and it waits for the fixture and the chip's own 800 ms tick. Raised to 85 s on 2026-12-27 (Round 14791, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// Failing-first: with lfApply made a no-op the guard stops at "the chip is on and the ring never came on".
// Round 13356 (w6): the Live frame chip, measured rather than assumed.
//
// The chip promises a flowing colour ring tracing the video frame. The ring is the .vp-liveframe element: the app adds lf-on to
// it from a timer while the chip is on and the controls are up. The guard presses the chip, waits for the tick, and asserts the
// class a person's eyes depend on - and asserts it is gone again when the chip goes off.
const assert = require('node:assert/strict');
const video = require('./round548-video-fixture.cjs');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(video());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.waitForTimeout(700);
  const look = () => p.evaluate(() => {
    const el = document.querySelector('.vp-liveframe');
    const btn = document.getElementById('liveFrameBtn');
    return { exists: !!el, on: el ? el.classList.contains('lf-on') : false, pressed: btn ? btn.getAttribute('aria-pressed') : null };
  });
  let s = await look();
  assert.equal(s.exists, true, 'the live frame ring is not on the page at all');
  assert.equal(s.pressed, 'false', 'the Live frame chip does not start off');
  await p.waitForTimeout(1200);
  s = await look();
  assert.equal(s.on, false, 'the chip is off and the ring is on');

  await p.evaluate(() => document.getElementById('liveFrameBtn').scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(400);
  await p.click('#liveFrameBtn');
  await p.waitForTimeout(1400);
  s = await look();
  assert.equal(s.pressed, 'true', 'the chip did not turn on');
  assert.equal(s.on, true, 'the chip is on and the ring never came on');

  await p.evaluate(() => document.getElementById('liveFrameBtn').scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(300);
  await p.click('#liveFrameBtn');
  await p.waitForTimeout(1400);
  s = await look();
  assert.equal(s.pressed, 'false', 'the chip did not turn off');
  assert.equal(s.on, false, 'the chip is off and the ring is still on');
  console.log('live frame traces the video frame while the chip is on, and stops when it is off');
});
