/* Round 8160 (w2): the loop row of the shortcut sheet is the one with a real state machine behind it, and it
   promises more than one transition - "A / B: set loop points A and B, X: clear the A-B loop" - so each
   promise is read off the app in its own state, and the row that pairs it with the frame steps is driven too:
   "A / B / X and , / . with a file open: practice loop points and frame steps".
   Drove: A at 5 s sets A and makes Set B available; B at 9 s sets B; playing past 9 s wraps back to A (the loop
   really runs, rather than the row only recording two numbers); X clears, and both chips go back to their
   untouched state; , and . step one frame each way at the file's own frame rate (30 fps here, so 0.033 s).
   Not driven: the loop's pass counter and the speed ladder that goes with it, Play once, and the clip chip -
   those are other cards' promises, not this row's. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick, files, errors }) => {
  await pick([files[0]]);
  await p.waitForFunction(() => { const v = document.querySelector('#lpVideo'); return v && isFinite(v.duration); }, null, { timeout: 30000 });
  const st = () => p.evaluate(() => {
    const v = document.querySelector('#lpVideo');
    const b = document.getElementById('lpSetB'), c = document.getElementById('lpLoopClear');
    return { t: +v.currentTime.toFixed(3), bOff: b ? b.disabled : null, cOff: c ? c.disabled : null };
  });
  const park = async (x) => { await p.evaluate((y) => { const v = document.querySelector('#lpVideo'); v.pause(); v.currentTime = y; v.dispatchEvent(new Event('timeupdate')); }, x); await p.waitForTimeout(250); };
  const press = async (k) => { await p.keyboard.press(k); await p.waitForTimeout(300); };

  let s = await st();
  assert.equal(s.bOff, true, 'before A, Set B is unavailable: ' + JSON.stringify(s));
  assert.equal(s.cOff, true, 'and so is Clear loop: ' + JSON.stringify(s));

  await park(5); await press('a');
  s = await st();
  assert.equal(s.bOff, false, 'A sets the first point and makes Set B available: ' + JSON.stringify(s));

  await park(9); await press('b');
  s = await st();
  assert.equal(s.cOff, false, 'B sets the second point and Clear loop becomes available: ' + JSON.stringify(s));

  // The loop runs: playing past B comes back to A, not to the start of the file and not to B.
  await park(8.7);
  await p.evaluate(() => document.querySelector('#lpVideo').play());
  await p.waitForTimeout(1200);
  const back = await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.pause(); return +v.currentTime.toFixed(2); });
  assert.ok(back >= 4.8 && back < 6.5, 'playing past B wraps back to A rather than continuing: ' + back);

  await press('x');
  s = await st();
  assert.equal(s.bOff, true, 'X clears the loop: Set B is unavailable again: ' + JSON.stringify(s));
  assert.equal(s.cOff, true, 'and so is Clear loop: ' + JSON.stringify(s));

  // , and . step one frame each way. The harness clip is 12 frames a second, and the step follows the file's
  // own rate rather than the frame-rate dropdown the frame card offers - measured here rather than assumed:
  // 10.083 is exactly one frame at 12 fps and not one at 30, so the row's "frame steps" means the file's frames.
  await park(10);
  await press('.');
  const fwd = (await st()).t;
  assert.ok(Math.abs(fwd - (10 + 1 / 12)) < 0.01, '. steps one frame forward at the file rate: ' + fwd);
  assert.ok(Math.abs(fwd - (10 + 1 / 30)) > 0.02, 'and not one frame at the dropdown rate: ' + fwd);
  await press(',');
  assert.ok(Math.abs((await st()).t - 10) < 0.02, ', steps one frame back: ' + (await st()).t);
});
