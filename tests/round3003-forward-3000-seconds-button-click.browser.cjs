// GUARD-BUDGET: 60 s - one boot and two clicks on the real app, measured alone on this box on 2026-12-31 (20 s).
//
// Round 3003: the Forward 3000 seconds button moves the open file forward 3000 seconds, stopping at the end.
// Round 16862 (w12): the guard never measured the 3000. The fixture is a two-second WAV and the handler is
// Math.min(v.duration || 0, (v.currentTime || 0) + 3000), so any step of 1.7 s or more clamps to the end -
// measured: with the step changed from 3000 to 5 in app-3, the guard still passed ("after=2", the end of the
// file). The number in the button's name is its promise, so the second half of this guard reads the position
// the handler asks for, with the media element's own clock taken out of the way: duration reads 100000 and
// currentTime records what is written to it. Red-first: with the step at 5 the repaired guard fails -
// "the button moves the file forward the 3000 seconds its name says (asked for 5.3)".
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => lpVideo.readyState >= 2);
  await p.waitForTimeout(500);

  // The promise round 316 wrote: it stops at the end of the file.
  await p.evaluate(() => { lpVideo.pause(); lpVideo.currentTime = 0.3; });
  await p.locator('#lpFwd3000Btn').click();
  await p.waitForTimeout(300);
  assert.ok(await p.evaluate(() => lpVideo.currentTime >= lpVideo.duration - 0.3),
    'on a file shorter than the step the click lands at the end');

  // The promise the button's name makes: the step itself.
  const jumped = await p.evaluate(() => {
    const v = lpVideo;
    let asked = null;
    Object.defineProperty(v, 'duration', { configurable: true, get: function () { return 100000; } });
    Object.defineProperty(v, 'currentTime', {
      configurable: true,
      get: function () { return 0.3; },
      set: function (x) { asked = x; }
    });
    document.getElementById('lpFwd3000Btn').click();
    return asked;
  });
  assert.ok(jumped !== null, 'the button asks the file to move at all');
  assert.ok(jumped > 2999 && jumped < 3001,
    'the button moves the file forward the 3000 seconds its name says (asked for ' + jumped + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the Forward 3000 seconds button moves the file forward 3000 seconds, stopping at the end');
});
