// Round 8801: the sleep timer's session recap counts the files you played, not just YouTube videos.
//
// The recap line says "This session: {m} min, {n} videos" and counted n from stats.plays, which is YouTube plays
// only (the app has counted local files as watching time since 8825, but never as plays). So a night spent watching
// local files was summarised as "0 videos" - the one line that tells a person what their evening was.
//
// The test uses the app's own sleep door, ?sleep=1, so the session is armed and the timer fires the way it does for
// a person, rather than a fixture reaching into the app's state. Red on the unpatched tree at "the recap counts the
// file the session played".
const assert = require('node:assert/strict');

require('./round445-harness.cjs')(async ({ p, pick, files, origin, errors }) => {
  await p.goto(origin + '/?sleep=1');
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
  await p.waitForTimeout(400);
  const armed = await p.evaluate(() => ({ sess: !!window.__vpSleepSess279, end: Number(localStorage.getItem('vp-sleep-end.v1')) || 0 }));
  assert.equal(armed.sess, true, 'the sleep door armed a session');
  assert.ok(armed.end > Date.now(), 'and a timer that is counting down');

  await pick([files[0]]);
  await p.waitForTimeout(500);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 5; v.play(); });
  await p.waitForTimeout(2000);
  const playing = await p.evaluate(() => ({ paused: document.querySelector('#lpVideo').paused }));
  assert.equal(playing.paused, false, 'the file is playing inside the session');

  // The timer is one minute; wait it out and read the recap line the app prints when it ends.
  await p.waitForFunction(() => !!document.getElementById('sleepMore') && !document.getElementById('sleepMore').hidden, null, { timeout: 80000 });
  await p.waitForTimeout(600);
  const label = await p.evaluate(() => (document.getElementById('sleepLabel') || {}).textContent || '');
  assert.ok(/This session/.test(label), `the recap line is there (${label})`);
  assert.ok(/1 video\b/.test(label), `and it counts the file the session played, in the singular (${label})`);
  assert.ok(!/1 videos/.test(label), `and does not write "1 videos" (${label})`);
  assert.ok(!/0 videos/.test(label), `and does not say the session played nothing (${label})`);

  assert.deepEqual(errors, [], 'no page errors');
  console.log('PASS round 8801: the sleep timer\'s session recap counts the local file the session played, so a night of files is not summarised as "0 videos"');
});
