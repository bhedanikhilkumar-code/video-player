// Round 9017: the sleep card can start a drift-off sound (Rain, Ocean, White noise) when the timer
// ends, for thirty minutes. "Keep watching 10 more min" then resumed the video underneath it - ten
// minutes of watching under rain chosen for falling asleep. The chip that resumes playback stops the
// sound, the way the timer stops it when the timer ends.
//
// Driver from round 8801/9016: ?sleep=1 arms the session, the file loops so the timer has something to
// stop, and the drift chip is set the way a person sets it, from the sleep card's own row.
const assert = require('node:assert/strict');

require('./round445-harness.cjs')(async ({ p, pick, files, origin, errors }) => {
  await p.goto(origin + '/?sleep=1');
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
  await p.waitForTimeout(400);
  assert.equal(await p.evaluate(() => !!window.__vpSleepSess279), true, 'the sleep door armed a session');

  const driftSet = await p.evaluate(() => {
    const chip = document.querySelector('#sleepAfterChips300 [data-k="rain"]');
    if (!chip) return false;
    chip.click();
    return !!window.__vpAmb270;
  });
  assert.equal(driftSet, true, 'the drift-off chip is there and the ambient player is on the page');

  await pick([files[0]]);
  await p.waitForTimeout(500);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.loop = true; v.currentTime = 1; v.play(); });
  await p.waitForTimeout(1200);

  await p.waitForFunction(() => !!document.getElementById('sleepMore') && !document.getElementById('sleepMore').hidden, null, { timeout: 90000 });
  const afterTimer = await p.evaluate(() => ({ amb: window.__vpAmb270.playing(), paused: document.querySelector('#lpVideo').paused }));
  assert.equal(afterTimer.amb, true, 'the drift sound is playing after the timer ended, got ' + JSON.stringify(afterTimer));
  assert.equal(afterTimer.paused, true, 'and the file the timer stopped is paused, got ' + JSON.stringify(afterTimer));

  await p.evaluate(() => document.getElementById('sleepMore').click());
  await p.waitForTimeout(1200);
  const afterKeep = await p.evaluate(() => ({ amb: window.__vpAmb270.playing(), paused: document.querySelector('#lpVideo').paused }));
  assert.equal(afterKeep.amb, false, 'keep watching stops the drift sound, got ' + JSON.stringify(afterKeep));
  assert.equal(afterKeep.paused, false, 'and the file plays again, got ' + JSON.stringify(afterKeep));
  assert.deepEqual(errors, [], 'no page errors');
  console.log('PASS 9017: "Keep watching" resumes the video and stops the drift-off sound the timer started');
});
