// GUARD-BUDGET: 40 s - measured XX s alone on 2026-12-22, plus the reload.
// Round 13321 (w6): the Reduce transparency checkbox, measured rather than assumed.
//
// The box promises solid cards instead of see-through glass while it is on, nothing while it is off, and that the choice
// survives a reload. The setting is off by default and no test in the tree names it.
// Run: NODE_PATH=/tmp/vp6/node_modules node tests/13321-solid-cards-when-transparency-is-reduced.browser.cjs
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(600);
  // The settings rows live inside the collapsed Help section: a person opens it first, so the guard does too.
  await p.click('#help .sec-toggle');
  await p.waitForTimeout(600);
  const look = () => p.evaluate(() => ({
    cls: document.documentElement.classList.contains('low-trans'),
    checked: (document.getElementById('a11yTrans') || {}).checked,
  }));
  let s = await look();
  assert.equal(s.checked, false, 'the Reduce transparency box does not start off');
  assert.equal(s.cls, false, 'the solid-card class is on the page with the box off');

  await p.click('label.dl-chk:has(#a11yTrans)');
  await p.waitForTimeout(400);
  s = await look();
  assert.equal(s.checked, true, 'the box did not turn on');
  assert.equal(s.cls, true, 'the box is on and the solid-card class is not on the page');

  await p.click('label.dl-chk:has(#a11yTrans)');
  await p.waitForTimeout(400);
  s = await look();
  assert.equal(s.checked, false, 'the box did not turn off');
  assert.equal(s.cls, false, 'the box is off and the solid-card class is still on the page');

  await p.click('label.dl-chk:has(#a11yTrans)');
  await p.waitForTimeout(300);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1200);
  await p.click('#help .sec-toggle');
  await p.waitForTimeout(600);
  s = await look();
  assert.equal(s.checked, true, 'the box did not survive the reload');
  assert.equal(s.cls, true, 'after the reload the cards are see-through again');

  console.log('13321: solid cards appear with the box on and survive a reload');
});
