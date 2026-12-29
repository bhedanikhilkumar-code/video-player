// Round 9858 (timers lane): the sleep timer's own setting, "Count down only while playing" (vp-sleep-playonly.v1), in
// both of its conditions. The label makes a time claim - "Pauses in 1:28" - and the setting decides whether paused time
// spends that claim or not. Neither condition had been measured.
// With the setting on, measured on the tip: the label holds at 1:28 through four seconds of pause while the stored end
// moves four seconds later, and it counts down again the moment playback resumes. With the setting off, the same pause
// spends the claim: the label drops and the stored end does not move.
// Nothing was false; this is the guard for the setting.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round9858-the-sleep-countdown-holds-while-paused.browser.cjs
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

const secs = (label) => {
  const m = /Pauses in (\d+):(\d\d)/.exec(String(label || ''));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

run(async ({ p, boot, pick, files }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const read = () => p.evaluate(() => ({
    label: (document.getElementById('sleepLabel') || {}).textContent,
    store: Number(localStorage.getItem('vp-sleep-end.v1')),
    paused: document.querySelector('#lpVideo').paused,
  }));
  const arm = async (playOnly) => {
    await p.evaluate((playOnly) => {
      localStorage.setItem('vp-sleep-playonly.v1', playOnly ? '1' : '0');
      localStorage.setItem('vp-sleep-end.v1', String(Date.now() + 90000));
    }, playOnly);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
    await pick([files[0]]);
    await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 2; v.play(); });
    await p.waitForTimeout(2000);
  };

  await boot();
  await arm(true);
  const playingOn = await read();
  assert.equal(playingOn.paused, false, 'the file is playing (' + JSON.stringify(playingOn) + ')');
  assert.ok(secs(playingOn.label) > 60, 'and the timer is counting (' + playingOn.label + ')');
  await p.evaluate(() => document.querySelector('#lpVideo').pause());
  await p.waitForTimeout(1200);
  const pausedOn = await read();
  await p.waitForTimeout(4000);
  const stillPausedOn = await read();
  assert.equal(stillPausedOn.paused, true, 'the file is paused');
  assert.equal(secs(stillPausedOn.label), secs(pausedOn.label), 'with the setting on the label holds while paused (' + JSON.stringify({ pausedOn, stillPausedOn }) + ')');
  assert.ok(stillPausedOn.store > pausedOn.store, 'and the stored end moved later instead, by the paused seconds (' + JSON.stringify({ pausedOn, stillPausedOn }) + ')');
  await p.evaluate(() => document.querySelector('#lpVideo').play());
  await p.waitForTimeout(2500);
  const resumedOn = await read();
  assert.ok(secs(resumedOn.label) < secs(stillPausedOn.label), 'and it counts down again once playback resumes (' + JSON.stringify({ stillPausedOn, resumedOn }) + ')');

  await arm(false);
  const playingOff = await read();
  assert.ok(secs(playingOff.label) > 60, 'the timer is counting (' + playingOff.label + ')');
  await p.evaluate(() => document.querySelector('#lpVideo').pause());
  await p.waitForTimeout(1200);
  const pausedOff = await read();
  await p.waitForTimeout(4000);
  const stillPausedOff = await read();
  assert.ok(secs(stillPausedOff.label) <= secs(pausedOff.label) - 3, 'with the setting off the label keeps counting while paused (' + JSON.stringify({ pausedOff, stillPausedOff }) + ')');
  assert.equal(stillPausedOff.store, pausedOff.store, 'and the stored end does not move (' + JSON.stringify({ pausedOff, stillPausedOff }) + ')');

  console.log('PASS the sleep countdown holds while paused when its setting is on, and spends the pause when it is off');
});
