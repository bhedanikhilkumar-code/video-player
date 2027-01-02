// GUARD-BUDGET: 60 s - one boot and one click on the real app, measured alone on this box on 2026-12-31.
//
// Round round1715: the 80 percent chip jumps the open file to 80 percent of its length.
// Round 17029 (w12): it asserted a tolerance as wide as the fraction itself, which on the two-second fixture allowed
// anything from about 40 percent to past the end - a chip that jumped somewhere else entirely passed it. Measured: the
// handler changed to 0.6 and round1715 still passed. It reads the place the handler asks for now, with the media
// element's clock out of the way: duration reads 100000 and currentTime records the write, so 80 percent is
// 80000. Red-first: with the handler at 0.6 the guard fails - "asked 60000, wanted 80000".
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => lpVideo.readyState >= 2);
  await p.waitForTimeout(500);
  const asked = await p.evaluate(() => {
    const v = lpVideo;
    let last = null;
    Object.defineProperty(v, 'duration', { configurable: true, get: function () { return 100000; } });
    Object.defineProperty(v, 'currentTime', { configurable: true, get: function () { return 1234; }, set: function (x) { last = x; } });
    document.getElementById('lpJump80Btn').click();
    return last;
  });
  assert.ok(asked !== null, 'the 80 percent chip jumps at all');
  assert.ok(Math.abs(asked - 80000) < 0.01, 'the 80 percent chip jumps to 80 percent of the file (asked ' + asked + ')');
  assert.deepEqual(errors, []);
  console.log('PASS the 80 percent chip jumps to 80 percent of the file');
});
