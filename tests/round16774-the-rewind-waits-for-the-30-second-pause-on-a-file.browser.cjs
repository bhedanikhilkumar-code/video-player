// GUARD-BUDGET: 120 s - two pauses on a real file (31 s and 20 s) plus two boots, measured alone on this box on 2026-12-31.
//
// Round 16770 (w12, timers lane): the "Rewind after a pause" row says "After a pause of 30 seconds or more, Play goes back a
// few seconds". round12729 pins the same rule through the fake player, and it does not finish here - killed at 120 s and again
// at 300 s with no verdict - so the rule has had no guard that runs. This one measures it on the real path with real seconds:
// a 31 s pause rewinds by the chosen 5 s, and a 20 s pause does not rewind at all.
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

run(async ({ p, boot, pick, files }) => {
  await boot();
  await p.evaluate(() => {
    const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    pr.rwPause = 5;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });

  const pauseFor = async (secs) => {
    await pick([files[0]]);
    await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 8; v.play(); });
    await p.waitForTimeout(700);
    await p.evaluate(() => document.querySelector('#lpVideo').pause());
    const at = await p.evaluate(() => +document.querySelector('#lpVideo').currentTime.toFixed(2));
    await p.waitForTimeout(secs * 1000);
    await p.evaluate(() => document.querySelector('#lpVideo').play());
    await p.waitForTimeout(400);
    const after = await p.evaluate(() => +document.querySelector('#lpVideo').currentTime.toFixed(2));
    await p.evaluate(() => document.querySelector('#lpVideo').pause());
    return { at, after };
  };

  const long = await pauseFor(31);
  assert.ok(long.after <= long.at - 3.5 && long.after >= long.at - 6.5,
    'a 31 s pause goes back the 5 s the row has picked (paused at ' + long.at + ', played on at ' + long.after + ')');

  const short = await pauseFor(20);
  assert.ok(short.after >= short.at - 0.5,
    'a 20 s pause is under the 30 s the row names, so it does not go back (paused at ' + short.at + ', played on at ' + short.after + ')');

  console.log('PASS the rewind waits for the 30-second pause the row names, and goes back the seconds picked');
});
