// GUARD-BUDGET: 90 s - one boot, one reload, one link load, and the sleep card opened.
// Round 13586 (lane 13): one sleep timer at a time, so the card's one sentence is true.
//
// The card has a single label that describes what the sleep timer will do, and several ways to arm it: the minute chips and
// a clock time set a stop time, the stop-after-videos chips and "Queue left" set a count of videos that finish. Two timers
// armed at once made the label describe the clock while the count stopped playback first - the sentence about a future
// moment was false. This pins the rule that the lit chip is the only timer running, in both directions, on the visible
// pressed state and the sentence, not on a constant.
const assert = require('node:assert/strict');

const state = (p) => p.evaluate(() => {
  const clock = Array.from(document.querySelectorAll('#sleepChips button')).map((b) => ({
    v: b.dataset.value, pressed: b.getAttribute('aria-pressed'), active: b.classList.contains('active'),
  }));
  return {
    label: document.getElementById('sleepLabel').textContent.trim(),
    clock,
    vids: Array.from(document.querySelectorAll('#sleepVidsChips button')).map((b) => ({
      v: b.dataset.v, pressed: b.getAttribute('aria-pressed'), active: b.classList.contains('active'),
    })),
    end: localStorage.getItem('vp-sleep-end.v1'),
  };
});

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
  const card = await p.evaluate(() => {
    const c = document.getElementById('ctl-sleep');
    const r = c && c.getBoundingClientRect();
    return { present: !!c, shown: !!(r && r.width > 0), clock: document.querySelectorAll('#sleepChips button').length,
      vids: document.querySelectorAll('#sleepVidsChips button').length };
  });
  assert.ok(card.present && card.clock === 6, 'the sleep card draws its six minute chips, saw ' + JSON.stringify(card));
  assert.ok(card.vids >= 5, 'the card draws the stop-after-videos chips and the queue-left chip, saw ' + JSON.stringify(card));

  // 1. a clock timer runs, then a stop-after-N chip is armed: the count replaces it, and the sentence follows the count.
  await p.evaluate(() => document.querySelector('#sleepChips button[data-value="30"]').click());
  await p.waitForTimeout(600);
  let s = await state(p);
  assert.ok(s.end, 'the 30 minute chip arms a clock timer, saw end ' + s.end);
  assert.ok(!/Will stop after/.test(s.label), 'the label describes the clock timer, saw ' + JSON.stringify(s.label));

  await p.evaluate(() => Array.from(document.querySelectorAll('#sleepVidsChips button')).find((b) => b.dataset.v === '1').click());
  await p.waitForTimeout(700);
  s = await state(p);
  assert.equal(s.label, 'Will stop after 1 more video', 'the sentence names the count that will stop playback');
  assert.ok(!s.end, 'the count replaced the clock timer, so no stop time is armed, saw ' + s.end);
  const clock30 = s.clock.find((c) => c.v === '30');
  assert.ok(!clock30.active && clock30.pressed !== 'true', 'the 30 minute chip is no longer lit, saw ' + JSON.stringify(clock30));
  const one = s.vids.find((c) => c.v === '1');
  assert.ok(one.active && one.pressed === 'true', 'the 1 video chip is the lit one, saw ' + JSON.stringify(one));

  // 2. the other direction: a count runs, then a clock timer is set: the count is dropped and the sentence follows the clock.
  await p.evaluate(() => Array.from(document.querySelectorAll('#sleepVidsChips button')).find((b) => b.dataset.v === '2').click());
  await p.waitForTimeout(600);
  s = await state(p);
  assert.equal(s.label, 'Will stop after 2 more videos', 'arming the count again replaces the clock, saw ' + JSON.stringify(s.label));
  assert.ok(!s.end, 'no stop time is armed while the count runs, saw ' + s.end);

  await p.evaluate(() => document.querySelector('#sleepChips button[data-value="15"]').click());
  await p.waitForTimeout(700);
  s = await state(p);
  assert.ok(s.end, 'the 15 minute chip arms a clock timer, saw ' + s.end);
  assert.ok(!/Will stop after/.test(s.label), 'the sentence describes the clock timer, saw ' + JSON.stringify(s.label));
  const vidsLit = s.vids.filter((c) => c.active || c.pressed === 'true');
  assert.equal(vidsLit.length, 0, 'no stop-after-videos chip is left lit under a clock timer, saw ' + JSON.stringify(vidsLit));
  console.log('sleep timer: one timer at a time, in both directions');
}).catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
