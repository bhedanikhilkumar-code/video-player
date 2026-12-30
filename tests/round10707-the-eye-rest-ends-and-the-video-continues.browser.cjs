// Round 10707 (w12, timers lane): the eye rest card promises two things in one sentence - "Look at something far away for
// 20 seconds. The video continues by itself." Round 9846 pinned what a stalled tab does to the count; it stopped before
// the end, so nothing measured that the rest finishes at its twentieth second and that the video really does start again
// on its own, without a tap.
// Measured on the tip with a local file, the rest set to 20 seconds and the rest's own tick driven: the overlay opens
// holding the file paused, it counts down from 20, and at the last tick the overlay goes and the file is playing again.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round10707-the-eye-rest-ends-and-the-video-continues.browser.cjs
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

run(async ({ p, boot, pick, files }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => {
    const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    pr.eyeRest = 20;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
  await pick([files[0]]);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 2; v.play(); });
  await p.waitForTimeout(800);
  // the rest counts itself down on its own one-second interval, so the guard drives the page clock rather than sitting
  // through twenty seconds
  await p.clock.install();

  const state = () => p.evaluate(() => {
    const o = document.getElementById('eyeOverlay268');
    const v = document.querySelector('#lpVideo');
    return { hidden: o ? o.hidden : null, sec: o && !o.hidden ? Number(o.querySelector('.eyeSec268').textContent) : null, paused: v.paused };
  });

  const opened = await p.evaluate(() => {
    for (let i = 0; i < 1400; i++) { window.__vpEyeTick268(); const o = document.getElementById('eyeOverlay268'); if (o && !o.hidden) return true; }
    return false;
  });
  assert.equal(opened, true, 'the rest opens');
  const first = await state();
  assert.ok(first.sec >= 19 && first.sec <= 20, 'and it starts at the twenty seconds it names (' + JSON.stringify(first) + ')');
  assert.equal(first.paused, true, 'holding the video paused under it (' + JSON.stringify(first) + ')');

  await p.clock.runFor(19500);
  const nearEnd = await state();
  assert.equal(nearEnd.hidden, false, 'the rest is still up just before its last second (' + JSON.stringify(nearEnd) + ')');
  assert.ok(nearEnd.sec !== null && nearEnd.sec <= 2, 'and it has counted down to the end (' + JSON.stringify(nearEnd) + ')');

  await p.clock.runFor(1500);
  const atEnd = await state();
  assert.equal(atEnd.hidden, true, 'the rest ends at its twentieth second instead of running on (' + JSON.stringify(atEnd) + ')');
  assert.equal(atEnd.paused, false, 'and the video continues by itself, with nobody tapping play (' + JSON.stringify(atEnd) + ')');

  console.log('PASS the eye rest ends at its twentieth second and the video continues by itself');
});
