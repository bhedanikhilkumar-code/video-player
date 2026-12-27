// GUARD-BUDGET: 120 s - measured 33 s alone on 2026-12-22, and it waits for the section to open, the layer to appear and Raised to 120 s on 2026-12-27 (Round 14791, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// one reload. Failing-first: with the layer forced hidden the guard stops at 'the box is on and the rain layer is hidden'.
// Round 13334 (w6): the Rain glass checkbox, measured rather than assumed.
//
// The row promises raindrops trickling down the video glass while it is on, nothing while it is off, and that the choice
// survives a reload. The setting is off by default and no test in the tree names it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(600);
  await p.click('#help .sec-toggle');
  await p.waitForTimeout(600);
  const look = () => p.evaluate(() => {
    const box = document.querySelector('.vpRain');
    const chk = document.getElementById('rainChk');
    return { exists: !!box, display: box ? getComputedStyle(box).display : 'missing', drops: box ? box.children.length : 0, checked: chk ? chk.checked : null };
  });
  let s = await look();
  assert.equal(s.checked, false, 'the Rain glass box does not start off');
  assert.ok(s.display === 'missing' || s.display === 'none', 'rain is on the page with the box off: ' + s.display);

  await p.click('label.dl-chk:has(#rainChk)');
  await p.waitForTimeout(500);
  s = await look();
  assert.equal(s.checked, true, 'the box did not turn on');
  assert.equal(s.exists, true, 'the box is on and there is no rain layer on the page');
  assert.notEqual(s.display, 'none', 'the box is on and the rain layer is hidden');
  assert.ok(s.drops > 0, 'the box is on and the rain layer holds nothing: ' + s.drops);

  await p.click('label.dl-chk:has(#rainChk)');
  await p.waitForTimeout(500);
  s = await look();
  assert.equal(s.checked, false, 'the box did not turn off');
  assert.equal(s.display, 'none', 'the box is off and the raindrops are still there: ' + s.display);

  await p.click('label.dl-chk:has(#rainChk)');
  await p.waitForTimeout(300);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1200);
  await p.click('#help .sec-toggle');
  await p.waitForTimeout(600);
  s = await look();
  assert.equal(s.checked, true, 'the box did not survive the reload');
  assert.notEqual(s.display, 'none', 'after the reload the raindrops are gone again');

  console.log('13334: rain glass trickles down the video glass and survives a reload');
});
