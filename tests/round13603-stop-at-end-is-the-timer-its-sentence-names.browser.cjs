// GUARD-BUDGET: 60 s - one boot, one reload, one link load.
// Round 13603 (lane 13): "stop at end of video" is the timer its sentence names.
//
// Round 13586 made the card carry one sleep timer at a time for the stop-after-videos chips. The stop-at-end chip is the same
// rule one control over: pressing it while a clock timer runs lit the chip, left the label on the countdown, and then paused
// playback at the end of the video - a lit control that is not the timer the sentence names.
const assert = require('node:assert/strict');

const state = (p) => p.evaluate(() => ({
  label: document.getElementById('sleepLabel').textContent.trim(),
  endPressed: document.getElementById('sleepEndBtn').getAttribute('aria-pressed'),
  clock: Array.from(document.querySelectorAll('#sleepChips button')).map((b) => ({ v: b.dataset.value, active: b.classList.contains('active') })),
  end: localStorage.getItem('vp-sleep-end.v1'),
}));

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => localStorage.setItem('vp-library.v1', JSON.stringify({
    hist: [], favs: [], later: [], queue: [{ id: 'dQw4w9WgXcQ', title: 'One' }, { id: '9bZkp7q19f0', title: 'Two' }],
  })));
  await p.reload();
  await p.waitForTimeout(1400);
  await p.locator('#linkInput').fill('https://youtu.be/dQw4w9WgXcQ');
  await p.locator('#loadBtn').click();
  await p.waitForTimeout(4000);

  // 1. a clock timer runs, then "stop at end of video" is armed: the end-of-video stop replaces it and the sentence says so.
  await p.evaluate(() => document.querySelector('#sleepChips button[data-value="30"]').click());
  await p.waitForTimeout(600);
  let s = await state(p);
  assert.ok(s.end, 'the 30 minute chip arms a clock timer, saw end ' + s.end);
  await p.evaluate(() => document.getElementById('sleepEndBtn').click());
  await p.waitForTimeout(700);
  s = await state(p);
  assert.equal(s.endPressed, 'true', 'the stop-at-end chip is lit');
  assert.equal(s.label, 'Stops at the end of this video.', 'the sentence names the stop that will happen');
  assert.ok(!s.end, 'the stop-at-end replaced the clock timer, so no stop time is armed, saw ' + s.end);
  const c30 = s.clock.find((c) => c.v === '30');
  assert.ok(!c30.active, 'the 30 minute chip is no longer lit, saw ' + JSON.stringify(c30));

  // 2. the other direction: a clock timer set while stop-at-end is armed drops it, so the lit chip and the sentence agree.
  await p.evaluate(() => document.querySelector('#sleepChips button[data-value="15"]').click());
  await p.waitForTimeout(700);
  s = await state(p);
  assert.ok(s.end, 'the 15 minute chip arms a clock timer, saw ' + s.end);
  assert.equal(s.endPressed, 'false', 'stop-at-end is no longer lit under a clock timer');
  assert.ok(!/Stops at the end/.test(s.label), 'the sentence describes the clock timer, saw ' + JSON.stringify(s.label));
  console.log('stop at end of video: the lit chip is the timer the sentence names');
}).catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
