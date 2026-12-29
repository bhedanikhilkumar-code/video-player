// GUARD-BUDGET: 120 s - measured 33 s alone on 2026-12-22, and it waits for the fixture, one scroll to the seek bar and two Raised to 120 s on 2026-12-27 (Round 14791, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// drags. Failing-first: with the box off the same drag must draw nothing, which is the first assertion in the guard.
// Round 13350 (w6): the Seek comet checkbox, measured rather than assumed.
//
// The row promises a glowing trail that follows your scrub. The sparks are transient elements inside a div with the class
// .vpSeekComet, appended to the body and removed when their animation ends, and they are spawned from the pointer moving on
// #seek while the thumb travels - so the guard presses the box, scrolls the bar into view, drags across it with a real mouse
// press and counts the sparks during the drag. With the box off the same drag must draw none.
const assert = require('node:assert/strict');
const video = require('./round548-video-fixture.cjs');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(video());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.waitForTimeout(800);
  await p.click('#help .sec-toggle');
  await p.waitForTimeout(600);
  const drag = async () => {
    // The bar has to be in the viewport before a drag means anything: a mouse press at a coordinate the bar is not at draws
    // nothing, and the first version of this probe measured exactly that and called the effect unreachable.
    await p.evaluate(() => document.getElementById('seek').scrollIntoView({ block: 'center' }));
    await p.waitForTimeout(700);
    const st = await p.evaluate(() => { const s = document.getElementById('seek'); const r = s.getBoundingClientRect(); return { x: r.left, y: r.top + r.height / 2, w: r.width }; });
    await p.mouse.move(st.x + st.w * 0.2, st.y);
    await p.mouse.down();
    for (let i = 1; i <= 8; i++) { await p.mouse.move(st.x + st.w * (0.2 + i * 0.07), st.y); await p.waitForTimeout(80); }
    const seen = await p.evaluate(() => { const b = document.querySelector('.vpSeekComet'); return b ? b.children.length : 0; });
    await p.mouse.up();
    await p.waitForTimeout(300);
    return seen;
  };
  const chk = () => p.evaluate(() => document.getElementById('scometChk').checked);
  assert.equal(await chk(), false, 'the Seek comet box does not start off');

  const offSparks = await drag();
  assert.equal(offSparks, 0, 'the box is off and the scrub still drew ' + offSparks + ' spark(s)');

  await p.click('#help .sec-toggle').catch(() => {});
  await p.waitForTimeout(200);
  await p.evaluate(() => { const c = document.getElementById('scometChk'); if (c && !c.checked) c.closest('label').click(); });
  await p.waitForTimeout(400);
  assert.equal(await chk(), true, 'the box did not turn on');

  const onSparks = await drag();
  assert.ok(onSparks > 0, 'the box is on, the bar was dragged, and no spark was drawn: ' + onSparks);

  console.log('seek comet draws a trail while you scrub, and none with the box off');
});
