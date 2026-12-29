// Round 3263: the daily alarm checks n.getHours()===hh && n.getMinutes()===mm on a
// 15-second tick. A page opened in the last seconds of the alarm minute first ticks
// in the NEXT minute, so the day was silently skipped. One minute of grace: a tick in
// the minute right after the alarm minute still rings (once - al.last guards repeats).
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  await c.addInitScript(() => {
    if (location.hostname !== 'localhost') return;
    var RD = window.Date;
    var FIXED = new RD(2026, 11, 5, 6, 31, 5).getTime(); // frozen one minute after a 06:30 alarm
    function FD() {
      if (arguments.length) return new (Function.prototype.bind.apply(RD, [null].concat([].slice.call(arguments))))();
      return new RD(FIXED);
    }
    FD.now = function () { return FIXED; };
    FD.UTC = RD.UTC; FD.parse = RD.parse; FD.prototype = RD.prototype;
    window.Date = FD;
    try {
      var pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.alarm290 = { on: true, hh: 6, mm: 30, last: '', src: '', skip: '', days: [], vol: 0 };
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
    } catch (e) {}
  });
  await boot();
  await p.waitForTimeout(19500); // at least one 15s alarm tick
  const last = await p.evaluate(() => {
    try { return (JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').alarm290 || {}).last; } catch (e) { return 'ERR'; }
  });
  require('node:assert/strict').equal(last, '2026-12-05', 'alarm rings one minute late instead of skipping the day');
  console.log('round3263 alarm grace OK');
});
