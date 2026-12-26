// GUARD-BUDGET: 95 s - measured 26 s alone on 2026-12-22, and it waits for the fixture and four volume presses. Raised to 95 s on 2026-12-27 (Round 14791, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// Failing-first: with the ripple build made a no-op the guard stops at "the box is on, the volume moved, and no ripple was
// drawn".
// Round 13346 (w6): the Volume waves checkbox, measured rather than assumed.
//
// The row promises ripples that follow the volume you set. The ripples are transient elements inside a div with the class
// .vpVwaves that removes each one when its animation ends, so the guard presses the volume the way a person can without a
// pointer - focus the slider, press the arrow keys - and counts the ripples straight after the press. With the box off the
// same presses must produce none.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, openSource }) => {
  await boot();
  await openSource();
  await p.waitForTimeout(500);
  await p.click('#help .sec-toggle');
  await p.waitForTimeout(600);
  const look = () => p.evaluate(() => {
    const box = document.querySelector('.vpVwaves');
    const chk = document.getElementById('vwaveChk');
    return { exists: !!box, display: box ? getComputedStyle(box).display : 'missing', waves: box ? box.children.length : 0, checked: chk ? chk.checked : null };
  });
  let s = await look();
  assert.equal(s.checked, false, 'the Volume waves box does not start off');

  await p.focus('#vol');
  for (let i = 0; i < 3; i++) { await p.keyboard.press('ArrowDown'); await p.waitForTimeout(120); }
  s = await look();
  assert.equal(s.waves, 0, 'the box is off and the volume still drew ' + s.waves + ' ripple(s)');

  await p.click('label.dl-chk:has(#vwaveChk)');
  await p.waitForTimeout(300);
  await p.focus('#vol');
  await p.keyboard.press('ArrowUp');
  await p.waitForTimeout(150);
  s = await look();
  assert.equal(s.checked, true, 'the box did not turn on');
  assert.equal(s.exists, true, 'the box is on, the volume moved, and there is no wave layer on the page');
  assert.ok(s.waves > 0, 'the box is on, the volume moved, and no ripple was drawn: ' + s.waves);

  console.log('volume waves follow the volume you set, and none are drawn with the box off');
});
