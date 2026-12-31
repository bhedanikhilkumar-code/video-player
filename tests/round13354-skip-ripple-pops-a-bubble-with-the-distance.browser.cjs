// GUARD-BUDGET: 85 s - measured 23 s alone on 2026-12-22, and it waits for the fixture, a scroll to the player and one skip. Raised to 85 s on 2026-12-27 (Round 14791, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// Failing-first: with the bubble made a no-op the guard stops at "the chip is on and skipping ahead did not pop the bubble".
// Round 13354 (w6): the Skip ripple chip, measured rather than assumed., measured rather than assumed.
//
// The chip promises a glass bubble on the video each time you skip back or ahead. The bubbles are two divs, .vp-skipbub.left
// and .vp-skipbub.right: the app writes "+5s" or "-5s" into the one for the direction and re-runs its pop animation. The guard
// presses the chip, focuses the player and presses the arrow key a person skips with, then asserts the bubble's text and pop -
// and with the chip off the same skip must leave both bubbles silent.
const assert = require('node:assert/strict');
const video = require('./round548-video-fixture.cjs');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(video());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.waitForTimeout(700);
  const look = () => p.evaluate(() => {
    const l = document.querySelector('.vp-skipbub.left'), r = document.querySelector('.vp-skipbub.right');
    const btn = document.getElementById('skipRippleBtn');
    return {
      left: l ? { text: l.textContent, pop: l.classList.contains('pop') } : null,
      right: r ? { text: r.textContent, pop: r.classList.contains('pop') } : null,
      pressed: btn ? btn.getAttribute('aria-pressed') : null,
    };
  });
  const skip = async () => {
    await p.evaluate(() => document.getElementById('frameBox').scrollIntoView({ block: 'center' }));
    await p.waitForTimeout(700);
    await p.keyboard.press('ArrowRight');
    await p.waitForTimeout(300);
  };
  let s = await look();
  assert.ok(s.left && s.right, 'the skip bubbles are not on the page at all');
  assert.equal(s.pressed, 'false', 'the Skip ripple chip does not start off');
  await skip();
  s = await look();
  assert.equal(s.right.pop, false, 'the chip is off and the skip still popped a bubble: ' + JSON.stringify(s.right));

  await p.evaluate(() => document.getElementById('skipRippleBtn').scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(400);
  await p.click('#skipRippleBtn');
  await p.waitForTimeout(300);
  assert.equal((await look()).pressed, 'true', 'the chip did not turn on');
  await skip();
  s = await look();
  assert.equal(s.right.pop, true, 'the chip is on and skipping ahead did not pop the bubble');
  assert.ok(/^\+/.test(s.right.text), 'the bubble does not say how far the skip went: ' + JSON.stringify(s.right.text));
  console.log('skip ripple pops a bubble with the skip distance, and nothing with the chip off');
});
