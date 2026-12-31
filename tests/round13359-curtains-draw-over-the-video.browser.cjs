// GUARD-BUDGET: 60 s - measured 23 s alone on this box on 2026-12-31 10:5x (the 25 s it carried said XX, a number
// nobody measured); it waits for the fixture and two presses of the chip, and the landing load is on top of that.
// Round 17067 (lane w27) raised it from 25 s.
// Round 13359 (w6): the Curtains chip, measured rather than assumed.
//
// The chip promises cinema curtains that open and close over the video. The curtains are two divs, .vp-curt.left and .vp-curt.right,
// and the app draws them by putting vp-curt-on on the document element - the class the stylesheet uses to slide them in. The guard
// presses the chip and asserts that class and the two curtain elements, then asserts the class is gone when the chip goes off.
const assert = require('node:assert/strict');
const video = require('./round548-video-fixture.cjs');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(video());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.waitForTimeout(700);
  const look = () => p.evaluate(() => {
    const l = document.querySelector('.vp-curt.left'), r = document.querySelector('.vp-curt.right');
    const btn = document.getElementById('curtainsBtn');
    return {
      curtains: !!l && !!r,
      drawn: document.documentElement.classList.contains('vp-curt-on'),
      closed: document.getElementById('frameBox').classList.contains('curt-closed'),
      pressed: btn ? btn.getAttribute('aria-pressed') : null,
    };
  });
  let s = await look();
  assert.equal(s.curtains, true, 'the two curtains are not in the frame at all');
  assert.equal(s.pressed, 'false', 'the Curtains chip does not start off');
  assert.equal(s.drawn, false, 'the chip is off and the curtains are drawn');

  await p.evaluate(() => document.getElementById('curtainsBtn').scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(400);
  await p.click('#curtainsBtn');
  await p.waitForTimeout(600);
  s = await look();
  assert.equal(s.pressed, 'true', 'the chip did not turn on');
  assert.equal(s.drawn, true, 'the chip is on and the curtains are not drawn');

  await p.evaluate(() => document.getElementById('curtainsBtn').scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(300);
  await p.click('#curtainsBtn');
  await p.waitForTimeout(600);
  s = await look();
  assert.equal(s.pressed, 'false', 'the chip did not turn off');
  assert.equal(s.drawn, false, 'the chip is off and the curtains are still drawn');
  console.log('curtains draw over the video while the chip is on, and open when it is off');
});
