// The local-file seek bar set only aria-valuenow, so a screen reader heard a
// bare percent ("37") with no time context; the YouTube seek bar and the mini
// player bar both speak formatted times. It now speaks "current / total" too.
require('./round445-harness.cjs')(async ({ p, pick, errors }) => {
  await pick();
  await p.waitForFunction(() => {
    const v = document.getElementById('lpVideo');
    return v && v.duration > 0;
  }, null, { timeout: 9000 });
  await p.evaluate(() => { document.getElementById('lpVideo').currentTime = 2; });
  await p.waitForFunction(() => {
    const t = document.getElementById('lpSeekBar').getAttribute('aria-valuetext');
    return t && /^\d+:\d\d \/ \d+:\d\d$/.test(t) && !t.startsWith('0:00');
  }, null, { timeout: 9000 });
  const vt = await p.evaluate(() => document.getElementById('lpSeekBar').getAttribute('aria-valuetext'));
  console.log('local seek bar speaks:', vt);
  require('node:assert/strict').deepEqual(errors, []);
  console.log('PASS local seek bar speaks formatted current and total time');
});
