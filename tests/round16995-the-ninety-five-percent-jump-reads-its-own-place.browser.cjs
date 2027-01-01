// GUARD-BUDGET: 60 s - one boot and one click on the real app, measured alone on this box on 2026-12-31.
//
// Round 1739: the Jump to 95 percent button moves the open file to ninety-five hundredths of its length.
// Round 16995 (w12): it asserted |currentTime - duration * 0.95| < 0.95, which on the two-second fixture allows
// anything from 47 percent to past the end - a chip that jumped to the middle passed it. Measured: 0.95 changed to
// 0.5 in the handler and round1739 printed "PASS the Jump to 95 percent button works". It reads the place the
// handler asks for now, with the media element's clock out of the way: duration reads 100000 and currentTime
// records the write, so 95 percent is 95000. Red-first: with the middle mutation in place the guard fails -
// "asked 50000, wanted 95000".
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
    document.getElementById('lpJump95Btn').click();
    return last;
  });
  assert.ok(asked !== null, 'the 95 percent chip jumps at all');
  assert.ok(Math.abs(asked - 95000) < 0.001, 'the 95 percent chip jumps to ninety-five hundredths of the file (asked ' + asked + ')');
  assert.deepEqual(errors, []);
  console.log('PASS the Jump to 95 percent button jumps to ninety-five hundredths of the file');
});
