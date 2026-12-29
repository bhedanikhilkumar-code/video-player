// GUARD-BUDGET: 125 s - measured 35 s alone on 2026-12-22, and it waits for the fixture, the aurora layer to appear, and one Raised to 125 s on 2026-12-27 (Round 14791, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// reload. Failing-first: with the layer forced hidden the guard stops at "the box is on and the aurora layer is hidden".
// Round 13335 (w6): the Aurora glow checkbox, measured rather than assumed.
//
// The row promises northern lights drifting over the video, nothing while the box is off, and that the choice survives a
// reload. The setting is off by default and no test in the tree names it. The layer is a div with the class .vpAurora and no
// id, so a guard written from the row's name would have looked for #vpAurora and found nothing.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, openSource }) => {
  await boot();
  await openSource();
  await p.waitForTimeout(500);
  await p.click('#help .sec-toggle');
  await p.waitForTimeout(600);
  const look = () => p.evaluate(() => {
    const box = document.querySelector('.vpAurora');
    const chk = document.getElementById('auroraChk');
    return { exists: !!box, display: box ? getComputedStyle(box).display : 'missing', ribbons: box ? box.children.length : 0, checked: chk ? chk.checked : null };
  });
  let s = await look();
  assert.equal(s.checked, false, 'the Aurora glow box does not start off');
  assert.ok(s.display === 'missing' || s.display === 'none', 'the aurora is on the page with the box off: ' + s.display);

  await p.click('label.dl-chk:has(#auroraChk)');
  await p.waitForTimeout(500);
  await p.waitForFunction(() => { const b = document.querySelector('.vpAurora'); return !!b && getComputedStyle(b).display !== 'none'; }, null, { timeout: 8000 }).catch((e) => { throw new Error('round13335-aurora-glow-drifts-over-the-video: the aurora overlay never came up within its timeout - the glow this guard measures is that element, so a timeout here is the finding, not a slow box: ' + e.message); });
  s = await look();
  assert.equal(s.checked, true, 'the box did not turn on');
  assert.equal(s.exists, true, 'the box is on and there is no aurora layer on the page');
  assert.notEqual(s.display, 'none', 'the box is on and the aurora layer is hidden');
  assert.ok(s.ribbons > 0, 'the box is on and the aurora layer holds nothing: ' + s.ribbons);

  await p.click('label.dl-chk:has(#auroraChk)');
  await p.waitForTimeout(600);
  s = await look();
  assert.equal(s.checked, false, 'the box did not turn off');
  assert.ok(s.display === 'none' || s.display === 'missing', 'the box is off and the aurora is still there: ' + s.display);

  await p.click('label.dl-chk:has(#auroraChk)');
  await p.waitForTimeout(300);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1200);
  await p.click('#help .sec-toggle');
  await p.waitForTimeout(600);
  s = await look();
  assert.equal(s.checked, true, 'the box did not survive the reload');

  console.log('aurora glow drifts over the video and survives a reload');
});
