// Round 10726 (w12, timers lane): the eye rest's second chip is "Keep it paused" - the person says they are not
// carrying on yet. It must leave the video paused, take the card away, and not put the card straight back up when the
// person presses play themselves: the count starts again from that moment, the way the interval is meant to work.
// Nothing measured the chip.
// Measured on the tip with a local file playing and the rest open: "Keep it paused" hides the card and leaves the file
// paused, the tick does not open it again while nothing plays, and the person's own play starts the video with the
// card still away.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round10726-keep-it-paused-means-the-rest-waits-for-you.browser.cjs
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

run(async ({ p, boot, pick, files }) => {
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
  await p.clock.install();

  const state = () => p.evaluate(() => {
    const o = document.getElementById('eyeOverlay268');
    const v = document.querySelector('#lpVideo');
    return { up: !!(o && !o.hidden), paused: v.paused };
  });

  const opened = await p.evaluate(() => {
    for (let i = 0; i < 1400; i++) {
      window.__vpEyeTick268();
      const o = document.getElementById('eyeOverlay268');
      if (o && !o.hidden) return true;
    }
    return false;
  });
  assert.equal(opened, true, 'the rest opens over the playing file');

  await p.evaluate(() => document.querySelector('#eyeOverlay268 .eyeStay268').click());
  await p.waitForTimeout(200);
  const stayed = await state();
  assert.equal(stayed.up, false, 'Keep it paused takes the card away (' + JSON.stringify(stayed) + ')');
  assert.equal(stayed.paused, true, 'and leaves the file paused (' + JSON.stringify(stayed) + ')');

  await p.evaluate(() => window.__vpEyeTick268());
  assert.equal((await state()).up, false, 'the tick does not put the card back while nothing plays');

  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.play(); });
  await p.waitForTimeout(500);
  await p.evaluate(() => window.__vpEyeTick268());
  const after = await state();
  assert.equal(after.up, false, 'and the person\'s own play does not bring it back either (' + JSON.stringify(after) + ')');
  assert.equal(after.paused, false, 'the video is playing (' + JSON.stringify(after) + ')');

  console.log('PASS Keep it paused leaves the video paused and does not put the card back');
});
