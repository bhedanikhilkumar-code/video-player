// GUARD-BUDGET: 60 s - one boot and one click on the real app, measured alone on this box on 2026-12-31.
//
// Round 1691: the Jump to 20 percent button moves the open file to a fifth of its length.
// Round 16994 (w12): it asserted |currentTime - duration * 0.2| < 0.6, which on the two-second fixture is a window
// from 0 to 50 percent - a chip that jumped to 45 percent passed it. It reads the place the handler asks for now,
// with the media element's clock out of the way: duration reads 100000 and currentTime records the write, so 20
// percent is 20000. Red-first: with the handler changed to 0.45 the guard fails - "asked 45000, wanted 20000".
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
    document.getElementById('lpJump20Btn').click();
    return last;
  });
  assert.ok(asked !== null, 'the 20 percent chip jumps at all');
  assert.ok(Math.abs(asked - 20000) < 0.001, 'the 20 percent chip jumps to a fifth of the file (asked ' + asked + ')');
  assert.deepEqual(errors, []);
  console.log('PASS the Jump to 20 percent button jumps to a fifth of the file');
});
