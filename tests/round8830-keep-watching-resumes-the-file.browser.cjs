// Round 8830: "Keep watching 10 more min" carries on with the file the sleep timer stopped.
//
// The sleep timer pauses the local file as well as the player (round 300). Its chip offered to carry on for ten more
// minutes, but the handler only started the embedded player again - so a person watching a file pressed it, got a
// fresh ten minute timer, and their video stayed paused. They asked to keep watching and nothing played.
//
// The timer now remembers the file it stopped, the way the limit card remembers what it paused (round 8821), and the
// chip resumes it. Red on the unpatched tree at "and the file the timer stopped is playing again".
const assert = require('node:assert/strict');
const st = (p) => p.evaluate(() => {
  const v = document.querySelector('#lpVideo'), m = document.getElementById('sleepMore');
  return { paused: v.paused, t: +v.currentTime.toFixed(1), chip: !!(m && !m.hidden),
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim() };
});

require('./round445-harness.cjs')(async ({ p, boot, pick, files, errors }) => {
  await boot();
  // Arm a sleep timer that runs out twelve seconds from now: the app stores the end time and reads it back on load,
  // and the margin covers the reload and the file being picked, so the timer runs out while the file is playing.
  await p.evaluate(() => { localStorage.setItem('vp-sleep-end.v1', String(Date.now() + 12000)); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
  await pick([files[0]]); await p.waitForTimeout(500);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 5; v.play(); });
  await p.waitForTimeout(14000);
  const fired = await st(p);
  assert.equal(fired.paused, true, `the timer paused the file when it ran out (${JSON.stringify(fired)})`);
  assert.equal(fired.chip, true, 'and the chip offering ten more minutes is showing');

  await p.evaluate(() => document.getElementById('sleepMore').click());
  await p.waitForTimeout(1200);
  const carried = await st(p);
  // The toast is not a reliable witness - another message (a badge) can land on top of it - so the proof that the
  // chip set a timer is that the chip went away (it only shows while the timer has ended) and the file runs on.
  assert.equal(carried.chip, false, 'and went away');
  assert.equal(carried.paused, false, 'and the file the timer stopped is playing again - the person asked to keep watching');
  await p.waitForTimeout(1500);
  const running = await st(p);
  assert.ok(running.t > carried.t, `and it is actually running on (${carried.t} -> ${running.t})`);

  assert.deepEqual(errors, [], 'no page errors');
  console.log('PASS round 8830: the sleep timer\'s "Keep watching 10 more min" resumes the local file the timer paused, not just the embedded player');
});
