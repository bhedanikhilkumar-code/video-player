// GUARD-BUDGET: 120 s - one boot and 103 clicks on the real app, measured alone on this box on 2026-12-31 (45 s).
//
// Round 16886 (w12): the "N seconds" seek family had 97 click guards and none of them read the number. Every one
// measured the button reaching an end - forward "currentTime >= duration - 0.3", back "currentTime < 0.2" from
// 1.5 - and the fixture is a two-second WAV, so any step above about 1.7 s lands on the same position. Measured
// on the base bundle: every seek constant in app-3 set to 7 s (40 forward handlers, 59 back), and six of the 97
// guards re-run alone - back 15, back 300, back 6000, forward 15, forward 300, forward 6000 - all six green.
//
// This guard reads the number instead, for the whole family in one boot. The media element's clock is taken out
// of the way: duration reads 100000 and currentTime reads 50000 and records what is written to it, so a forward
// button must ask for 50000 + N and a back button for 50000 - N, N being the number in its own id. Red-first: with
// the same all-steps-to-7 mutation in place, 98 of the 103 buttons are wrong.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => lpVideo.readyState >= 2);
  await p.waitForTimeout(500);

  const rows = await p.evaluate(() => {
    const v = lpVideo, HERE = 50000;
    let asked = null;
    Object.defineProperty(v, 'duration', { configurable: true, get: function () { return 100000; } });
    Object.defineProperty(v, 'currentTime', {
      configurable: true,
      get: function () { return HERE; },
      set: function (x) { asked = x; }
    });
    const ids = [].slice.call(document.querySelectorAll('[id^="lpFwd"],[id^="lpBack"]'))
      .map(function (b) { return b.id; })
      .filter(function (id) { return /^lp(Fwd|Back)\d+Btn$/.test(id); });
    return ids.map(function (id) {
      const m = id.match(/^lp(Fwd|Back)(\d+)Btn$/);
      asked = null;
      let err = '';
      try { document.getElementById(id).click(); } catch (e) { err = String(e); }
      return { id: id, dir: m[1], n: +m[2], asked: asked, err: err };
    });
  });

  assert.ok(rows.length >= 100, 'the page still offers the seek family (' + rows.length + ' buttons)');
  const wrong = rows.filter(function (r) {
    if (r.err || r.asked === null) return true;
    const want = 50000 + (r.dir === 'Fwd' ? r.n : -r.n);
    return Math.abs(r.asked - want) > 0.001;
  });
  const first = wrong.slice(0, 6).map(function (r) {
    return r.id + ' asked ' + r.asked + (r.err ? ' (' + r.err + ')' : '');
  }).join('; ');
  assert.equal(wrong.length, 0,
    'every seek button asks for the seconds in its name (' + wrong.length + ' of ' + rows.length + ' wrong: ' + first + ')');

  assert.deepEqual(errors, []);
  console.log('PASS all ' + rows.length + ' seek buttons ask for the seconds their names say');
});
