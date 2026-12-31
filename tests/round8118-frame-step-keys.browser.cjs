/* Round 8118 (w2) - a pin, not a fix. The sheet says "(" and ")" choose the previous / next frame step
   size. The observable is #lpFps, the select that names the size, and the thing the size is FOR: the
   Step forward button must move the playhead by one frame at the size chosen. A pin on the select
   alone would pass while the step ignored it, so both are asserted.
   All of it passes on the tree as it stands. Proven able to fail: with the ")" handler's
   selectedIndex write removed in a mutation that was not committed, the first assertion goes red. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick, files, origin }) => {
  await p.goto(origin + '/?v=dQw4w9WgXcQ&cb=8118');
  await p.waitForFunction(() => window.__vpMainOk325 && !document.getElementById('controls').hidden);
  await pick(files.slice(0, 1));
  await p.waitForFunction(() => document.querySelector('#lpVideo').readyState >= 2);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.pause(); });
  await p.waitForTimeout(600);

  const fps = () => p.evaluate(() => { const s = document.getElementById('lpFps'); return { value: s.value, label: s.options[s.selectedIndex].textContent.trim(), at: s.selectedIndex, count: s.options.length }; });
  const press = async (k) => {
    await p.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); });
    await p.keyboard.press(k);
    await p.waitForTimeout(280);
    return fps();
  };

  const start = await fps();
  assert.equal(start.label, '30 fps', 'the step size starts at 30 fps: ' + JSON.stringify(start));

  const next1 = await press(')');
  assert.equal(next1.label, '60 fps', ') moves to the next step size: ' + JSON.stringify(next1));
  const next2 = await press(')');
  assert.equal(next2.label, '60 fps', 'and stops at the last one instead of wrapping: ' + JSON.stringify(next2));

  const back1 = await press('(');
  assert.equal(back1.label, '30 fps', '( moves back one step size: ' + JSON.stringify(back1));
  await press('('); await press('(');
  const back2 = await press('(');
  assert.equal(back2.label, '24 fps', 'and stops at the first one: ' + JSON.stringify(back2));

  // the size is what the Step forward button uses: one frame at 24 fps
  const step = async () => {
    await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 5.0; });
    await p.waitForTimeout(300);
    await p.evaluate(() => document.getElementById('lpFrameNext').click());
    await p.waitForTimeout(300);
    return p.evaluate(() => document.querySelector('#lpVideo').currentTime);
  };
  const at24 = await step();
  assert.ok(Math.abs(at24 - (5.0 + 1 / 24)) < 0.01, 'at 24 fps one step is a 24th of a second: ' + at24);

  await p.evaluate(() => { const s = document.getElementById('lpFps'); s.selectedIndex = 3; s.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForTimeout(250);
  const at60 = await step();
  assert.ok(Math.abs(at60 - (5.0 + 1 / 60)) < 0.01, 'and at 60 fps a sixtieth: ' + at60);

  console.log('Round 8118 frame step keys: ( and ) move the step size, clamp at both ends, and the size is what the step uses');
});
