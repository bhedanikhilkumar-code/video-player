// Round 9016: the sleep timer's line said "Sleep timer finished - paused. Press Play to continue." even
// when nothing was playing when it fired - the state a person meets every night they fall asleep to a
// video shorter than the timer. Nothing was paused and Press Play would have replayed a finished video,
// so the sentence described an action the timer did not take. Round 8809 made the chip that carries the
// recap conditional on the timer having stopped something playing; the sentence follows the same fact.
//
// The driver is round 8801's, unlooped: the file plays and ends before the one-minute timer, which is the
// state this round is about.
const assert = require('node:assert/strict');

require('./round445-harness.cjs')(async ({ p, pick, files, origin, errors }) => {
  await p.goto(origin + '/?sleep=1');
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
  await p.waitForTimeout(400);
  assert.equal(await p.evaluate(() => !!window.__vpSleepSess279), true, 'the sleep door armed a session');

  await pick([files[0]]);
  await p.waitForTimeout(500);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.loop = false; v.currentTime = 1; v.play(); });
  await p.waitForTimeout(1500);
  // Nothing is playing when the timer fires: the person stopped it themselves, or the video ended while
  // they slept. Either way the timer stopped nothing, which is the state this round is about - and pausing
  // reaches it without depending on how long the sample file happens to be.
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.pause(); });
  await p.waitForFunction(() => { const v = document.querySelector('#lpVideo'); return !!v && v.paused; }, null, { timeout: 10000 });

  await p.waitForFunction(() => /Sleep timer finished/.test((document.getElementById('sleepLabel') || {}).textContent || ''), null, { timeout: 90000 });
  await p.waitForTimeout(400);
  const label = await p.evaluate(() => (document.getElementById('sleepLabel') || {}).textContent || '');
  assert.ok(/Sleep timer finished/.test(label), 'the timer reported that it finished (' + label + ')');
  assert.ok(!/paused/.test(label), 'a timer that stopped nothing does not claim it paused something, got ' + JSON.stringify(label));
  assert.ok(!/Press Play to continue/.test(label), 'and does not tell the person to press Play on a finished video, got ' + JSON.stringify(label));
  assert.ok(/This session/.test(label), 'the recap is still there (' + label + ')');
  assert.deepEqual(errors, [], 'no page errors');
  console.log('PASS 9016: a timer that fired with nothing playing says it finished, and does not claim a pause it never made');
});
