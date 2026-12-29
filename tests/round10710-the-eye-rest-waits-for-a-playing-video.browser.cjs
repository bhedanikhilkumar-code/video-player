// Round 10710 (w12, timers lane): the eye rest only makes sense over a video that is playing - a break that interrupts
// nothing is not a break, and it would still cover the picture. Its own row says the video pauses for the break, which
// assumes there is a playing video to pause.
// Measured on the tip with a local file and the rest set to 20 seconds: with the file paused, driving the rest's own tick
// 1400 times never opens the overlay, and playing the file again lets the same tick open it.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round10710-the-eye-rest-waits-for-a-playing-video.browser.cjs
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
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 2; v.pause(); });
  await p.waitForTimeout(600);

  const pausedRun = await p.evaluate(() => {
    const v = document.querySelector('#lpVideo');
    let opened = false;
    for (let i = 0; i < 1400; i++) { window.__vpEyeTick268(); const o = document.getElementById('eyeOverlay268'); if (o && !o.hidden) { opened = true; break; } }
    return { opened: opened, paused: v.paused };
  });
  assert.equal(pausedRun.paused, true, 'the file is paused while the ticks run (' + JSON.stringify(pausedRun) + ')');
  assert.equal(pausedRun.opened, false, 'and the rest does not open over a video that is not playing (' + JSON.stringify(pausedRun) + ')');

  const afterPlay = await p.evaluate(() => {
    const v = document.querySelector('#lpVideo'); v.play();
    for (let i = 0; i < 1400; i++) { window.__vpEyeTick268(); const o = document.getElementById('eyeOverlay268'); if (o && !o.hidden) return true; }
    return false;
  });
  assert.equal(afterPlay, true, 'and it does open once the video is playing again');

  console.log('PASS the eye rest waits for a playing video, and opens when one plays');
});
