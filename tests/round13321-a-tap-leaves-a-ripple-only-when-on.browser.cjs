// GUARD-BUDGET: 40 s - measured XX s alone on 2026-12-22, plus the reload.
// Round 13321 (w6): the Tap ripples checkbox, measured rather than assumed.
//
// The box promises a ring where the page is tapped while it is on, and nothing while it is off. The setting is off by
// default and no test in the tree names it.
// Run: NODE_PATH=/tmp/vp6/node_modules node tests/13321-a-tap-leaves-a-ripple-only-when-on.browser.cjs
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(600);
  // The settings rows live inside the collapsed Help section: a person opens it first, so the guard does too.
  await p.click('#help .sec-toggle');
  await p.waitForTimeout(600);
  const rings = () => p.evaluate(() => document.querySelectorAll('.vpTapRip').length);
  const tapPage = async () => {
    await p.mouse.click(200, 300);
    await p.waitForTimeout(150);
    return rings();
  };
  assert.equal(await p.evaluate(() => (document.getElementById('tapRipChk') || {}).checked), false, 'the Tap ripples box does not start off');
  assert.equal(await tapPage(), 0, 'a tap leaves a ring with the box off');

  await p.click('label.dl-chk:has(#tapRipChk)');
  await p.waitForTimeout(400);
  assert.equal(await p.evaluate(() => document.getElementById('tapRipChk').checked), true, 'the box did not turn on');
  const on = await tapPage();
  assert.ok(on > 0, 'the box is on and a tap leaves no ring: ' + on);

  await p.waitForTimeout(900);
  assert.equal(await rings(), 0, 'a ring stayed on the page after its half second');

  await p.click('label.dl-chk:has(#tapRipChk)');
  await p.waitForTimeout(400);
  assert.equal(await tapPage(), 0, 'the box is off and a tap still leaves a ring');

  await p.click('label.dl-chk:has(#tapRipChk)');
  await p.waitForTimeout(300);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1200);
  await p.click('#help .sec-toggle');
  await p.waitForTimeout(600);
  assert.equal(await p.evaluate(() => document.getElementById('tapRipChk').checked), true, 'the box did not survive the reload');
  const after = await tapPage();
  assert.ok(after > 0, 'after the reload a tap leaves no ring: ' + after);

  console.log('13321: a tap leaves a ring only while the box is on, and the choice survives a reload');
});
