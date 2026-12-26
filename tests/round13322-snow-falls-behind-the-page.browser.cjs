// GUARD-BUDGET: 40 s - measured XX s alone on 2026-12-22, plus the reload.
// Round 13322 (w6): the Snowfall checkbox, measured rather than assumed.
//
// The box promises snowflakes behind the page while it is on, nothing while it is off, and that the choice survives a
// reload. The setting is off by default and no test in the tree names it.
// Run: NODE_PATH=/tmp/vp6/node_modules node tests/13322-snow-falls-behind-the-page.browser.cjs
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(600);
  // The settings rows live inside the collapsed Help section: a person opens it first, so the guard does too.
  await p.click('#help .sec-toggle');
  await p.waitForTimeout(600);
  const look = () => p.evaluate(() => {
    const box = document.getElementById('vpSnow');
    const chk = document.getElementById('snowChk');
    return {
      exists: !!box,
      display: box ? getComputedStyle(box).display : 'missing',
      flakes: box ? box.children.length : 0,
      checked: chk ? chk.checked : null,
    };
  });
  let s = await look();
  assert.equal(s.checked, false, 'the Snowfall box does not start off');
  assert.ok(s.display === 'missing' || s.display === 'none', 'snow is on the page with the box off: ' + s.display);

  await p.click('label.dl-chk:has(#snowChk)');
  await p.waitForTimeout(500);
  s = await look();
  assert.equal(s.checked, true, 'the box did not turn on');
  assert.equal(s.exists, true, 'the box is on and there is no snow layer on the page');
  assert.notEqual(s.display, 'none', 'the box is on and the snow layer is hidden');
  assert.ok(s.flakes > 0, 'the box is on and the snow layer holds no flakes: ' + s.flakes);

  await p.click('label.dl-chk:has(#snowChk)');
  await p.waitForTimeout(500);
  s = await look();
  assert.equal(s.checked, false, 'the box did not turn off');
  assert.equal(s.display, 'none', 'the box is off and the snow is still falling: ' + s.display);

  await p.click('label.dl-chk:has(#snowChk)');
  await p.waitForTimeout(300);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1200);
  await p.click('#help .sec-toggle');
  await p.waitForTimeout(600);
  s = await look();
  assert.equal(s.checked, true, 'the box did not survive the reload');
  assert.notEqual(s.display, 'none', 'after the reload the snow is gone again');

  console.log('13322: snowfall shows flakes behind the page and survives a reload');
});
