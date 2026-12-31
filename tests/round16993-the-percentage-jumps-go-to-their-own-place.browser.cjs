// GUARD-BUDGET: 90 s - one boot and nine clicks on the real app, measured alone on this box on 2026-12-31 (28 s).
//
// Round 16993 (w12): nine chips jump the open file to a place of their own - 10%, 20%, a quarter, the middle, a
// half, three quarters, 90%, 95%, and one second before the end - and their guards measure a fraction of a
// TWO-SECOND fixture with a tolerance wide enough to swallow the difference. Measured on the base bundle: the 95%
// chip changed to seek to the middle (0.95 to 0.5) and round1739 still passed, because |1.0 - 1.9| is 0.9 and the
// guard allows 0.95. The 20% chip at 45% passes the same way, and the near-end chip and the middle chip both land
// on 1.0 on this fixture.
//
// This guard reads the place each chip asks for, with the media element's clock out of the way: duration reads
// 100000 and currentTime reads 1234 and records what is written to it. Red-first: with the 95%-to-the-middle
// mutation in place it fails, "lpJump95Btn asked 50000, wanted 95000".
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => lpVideo.readyState >= 2);
  await p.waitForTimeout(500);

  const want = {
    lpTenPctBtn: 10000, lpJump20Btn: 20000, lpQuarterBtn: 25000, lpMidBtn: 50000, lpHalfBtn: 50000,
    lpThreeQBtn: 75000, lpNinetyPctBtn: 90000, lpJump95Btn: 95000, lpEndBtn: 99999
  };
  const asked = await p.evaluate(function (want) {
    const v = lpVideo, HERE = 1234;
    let last = null;
    Object.defineProperty(v, 'duration', { configurable: true, get: function () { return 100000; } });
    Object.defineProperty(v, 'currentTime', {
      configurable: true,
      get: function () { return HERE; },
      set: function (x) { last = x; }
    });
    const out = {};
    Object.keys(want).forEach(function (id) {
      last = null;
      try { document.getElementById(id).click(); } catch (e) { last = 'threw ' + e; }
      out[id] = last;
    });
    return out;
  }, want);

  const wrong = Object.keys(want).filter(function (id) {
    return typeof asked[id] !== 'number' || Math.abs(asked[id] - want[id]) > 0.001;
  });
  assert.equal(wrong.length, 0, 'every percentage chip jumps to its own place (' + wrong.map(function (id) {
    return id + ' asked ' + asked[id] + ', wanted ' + want[id];
  }).join('; ') + ')');

  assert.deepEqual(errors, []);
  console.log('PASS all nine percentage chips jump to the place their names say');
});
