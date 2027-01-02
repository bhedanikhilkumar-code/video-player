// GUARD-BUDGET: 60 s - one boot and one click on the real app, measured alone on this box on 2026-12-31.
//
// Round 1219: the Jump near the end button moves the open file to one second before its end.
// Round 16997 (w12): it asserted |currentTime - (duration - 1)| < 0.15, which on the two-second fixture is 1.0 -
// the same place the middle chip takes - so a chip that jumped to the middle passed it. It reads the place the
// handler asks for now, with the media element's clock out of the way: duration reads 100000 and currentTime
// records the write, so one second before the end is 99999. Red-first: with the handler changed to seek to the
// middle the guard fails - "asked 50000, wanted 99999".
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
    document.getElementById('lpEndBtn').click();
    return last;
  });
  assert.ok(asked !== null, 'the near-end chip jumps at all');
  assert.ok(Math.abs(asked - 99999) < 0.001, 'the near-end chip jumps to one second before the end (asked ' + asked + ')');
  assert.deepEqual(errors, []);
  console.log('PASS the Jump near the end button jumps to one second before the end');
});
