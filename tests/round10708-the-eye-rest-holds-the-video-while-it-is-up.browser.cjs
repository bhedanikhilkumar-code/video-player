// Round 10708 (w12, timers lane): the eye rest card says "Rest your eyes for a minute" and holds the video paused under it.
// Round 10707 pins that the rest ends and the video continues by itself; this pins the other half of the same promise -
// that while the rest is up the video stays paused, even if something asks it to play, because a break that a stray play
// can cut short is not a break.
// Measured on the tip with a local file and the rest opened: the file is paused, calling play() on the element leaves it
// paused while the overlay is up, and the rest still finishes.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round10708-the-eye-rest-holds-the-video-while-it-is-up.browser.cjs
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
  // the rest counts down on its own one-second interval, so the guard drives the page clock to reach the end of it
  await p.clock.install();

  const state = () => p.evaluate(() => {
    const o = document.getElementById('eyeOverlay268');
    const v = document.querySelector('#lpVideo');
    return { hidden: o ? o.hidden : null, paused: v.paused };
  });

  const opened = await p.evaluate(() => {
    for (let i = 0; i < 1400; i++) { window.__vpEyeTick268(); const o = document.getElementById('eyeOverlay268'); if (o && !o.hidden) return true; }
    return false;
  });
  assert.equal(opened, true, 'the rest opens');
  assert.equal((await state()).paused, true, 'and the video is paused under it');

  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.play().catch(function () {}); });
  await p.waitForTimeout(700);
  const asked = await state();
  assert.equal(asked.hidden, false, 'the rest is still up (' + JSON.stringify(asked) + ')');
  assert.equal(asked.paused, true, 'and the video is still paused, so a stray play cannot cut the break short (' + JSON.stringify(asked) + ')');

  await p.clock.runFor(21000);
  const after = await state();
  assert.equal(after.hidden, true, 'and the rest still finishes at its own end (' + JSON.stringify(after) + ')');
  assert.equal(after.paused, false, 'and the video starts again by itself then (' + JSON.stringify(after) + ')');

  console.log('PASS the eye rest holds the video paused while it is up, even when something asks it to play');
});
