// Round 8801, the plural half: two files in a session read "2 videos", and the singular row cannot be reached by it.
//
// The recap line picks its words from the count now, so both numbers have to be driven: one file reads "1 video",
// two read "2 videos", and neither says the other's words. Uses the app's own ?sleep=1 door like the singular test.
const assert = require('node:assert/strict');

require('./round445-harness.cjs')(async ({ p, pick, files, origin, errors }) => {
  await p.goto(origin + '/?sleep=1');
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
  await p.waitForTimeout(400);
  await pick([files[0], files[1]]);
  await p.waitForTimeout(500);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 5; v.play(); });
  await p.waitForTimeout(1500);
  // the second file of the session, started the way a person starts it
  await p.evaluate(() => document.getElementById('lpNext').click());
  await p.waitForTimeout(1500);
  const two = await p.evaluate(() => ({ paused: document.querySelector('#lpVideo').paused, plays: window.__vpLocalPlays8801 || 0 }));
  assert.equal(two.paused, false, 'the second file is playing inside the session');
  assert.ok(two.plays >= 2, `and the app counted two files (${two.plays})`);

  await p.waitForFunction(() => !!document.getElementById('sleepMore') && !document.getElementById('sleepMore').hidden, null, { timeout: 80000 });
  await p.waitForTimeout(600);
  const label = await p.evaluate(() => (document.getElementById('sleepLabel') || {}).textContent || '');
  assert.ok(/2 videos/.test(label), `two files read as two videos (${label})`);
  assert.ok(!/1 videos/.test(label), `and never "1 videos" (${label})`);
  assert.ok(!/1 video\b/.test(label), `and the singular is not reached by a two file session (${label})`);

  assert.deepEqual(errors, [], 'no page errors');
  console.log('PASS round 8801b: a two file session reads "2 videos", and the singular row is not reached by it');
});
