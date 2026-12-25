// Round 10721 (w12, timers lane): the sleep timer's own sentence is that it stops playback. A rest card that ends
// afterwards used to resume it: the eye rest pauses the file, the timer reaches its time while the rest is up, and the
// rest's own "the video continues by itself" played it again - so the timer said it had stopped the video and the
// video carried on. The app already keeps the rule elsewhere (sleepPaused, and the local file's own play handler that
// clears it on an explicit tap); the rest's resume never asked.
// Measured on the tip with a local file playing: a one-minute timer run down to nineteen seconds, the eye rest opened,
// and the clock run through both - the timer finishes inside the rest, the rest ends, and the file is playing again.
// It must stay stopped.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round10721-the-rest-does-not-undo-the-sleep-timer.browser.cjs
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

  // the timer is armed through the app's own box, and the clock is installed before it is
  await p.clock.install();
  await p.evaluate(() => {
    document.getElementById('sleepMinutes').value = '1';
    document.getElementById('sleepStart').click();
  });
  await p.clock.runFor(1000);
  const state = () => p.evaluate(() => {
    const o = document.getElementById('eyeOverlay268');
    const v = document.querySelector('#lpVideo');
    return {
      restUp: !!(o && !o.hidden),
      paused: v.paused,
      label: (document.getElementById('sleepLabel') || {}).textContent || ''
    };
  });
  assert.match((await state()).label, /Pauses in 0:5\d/, 'the one-minute timer is running (' + (await state()).label + ')');

  // run it down to nineteen seconds, then open the rest over the playing file
  await p.clock.runFor(41000);
  const nearly = await state();
  assert.match(nearly.label, /Pauses in 0:1\d/, 'nineteen seconds are left (' + nearly.label + ')');
  assert.equal(nearly.paused, false, 'and the file is still playing');

  const opened = await p.evaluate(() => {
    for (let i = 0; i < 1400; i++) {
      window.__vpEyeTick268();
      const o = document.getElementById('eyeOverlay268');
      if (o && !o.hidden) return true;
    }
    return false;
  });
  assert.equal(opened, true, 'the eye rest opens over the playing file');
  assert.equal((await state()).paused, true, 'and the file is paused under it');

  // the timer reaches its time inside the rest, and the rest ends after it
  await p.clock.runFor(20000);
  const during = await state();
  assert.equal(during.restUp, false, 'the rest has ended by now (' + JSON.stringify(during) + ')');
  assert.equal(during.paused, true, 'so the file the timer stopped stays stopped, not played again by the rest (' + JSON.stringify(during) + ')');
  assert.match(during.label, /finished|Stopped/i, 'and the card still says the timer finished (' + during.label + ')');

  console.log('PASS a rest that ends after the sleep timer does not undo the stop');
});
