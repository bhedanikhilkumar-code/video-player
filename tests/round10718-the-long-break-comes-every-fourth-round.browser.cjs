// Round 10718 (w12, timers lane): the Focus card's checkbox promises "Long break every 4 rounds (3x longer)" and the
// row's own comment says the fourth round's break runs three times the picked break length and the ring says so.
// Nothing measured the fourth round, and this guard could not: the shortest plan is 15/3, so it drove three real
// rounds and the fourth with p.clock.runFor, which replays every 500 ms tick the card sets - about 8300 of them.
// Measured alone on the tip it was killed at 240 s, so the round never ran anywhere and the promise was unmeasured.
//
// Re-formed: the card keeps "rounds done today" in vp-focus.v1 and reads it at boot, so three finished rounds are
// seeded there and the guard drives the fourth for real. The clock still drives the card's own interval, but a jump
// (fastForward, one callback per timer) replaces the tick-by-tick replay, so the guard finishes in about twenty
// seconds. What it asserts is unchanged and now measured: the fourth round's break says "Long break", runs 3 x 3
// minutes rather than 3, names itself in the toast, pauses the video, is still running eight minutes in, and ends
// back on "Focus" with the video playing again.
// Run: NODE_PATH=<node_modules> node tests/round10718-the-long-break-comes-every-fourth-round.browser.cjs
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

run(async ({ p, boot, pick, files }) => {
  // three rounds already finished today, the 15 / 3 plan picked, and the long break ticked
  const seeded = await p.evaluate(() => {
    const d = new Date();
    const day = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const v = { day: day, rounds: 3, pick: 2, auto: true, long312: true };
    localStorage.setItem('vp-focus.v1', JSON.stringify(v));
    return JSON.stringify(v);
  });

  await boot();
  await pick([files[0]]);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 2; v.play(); });
  await p.waitForTimeout(800);

  const card = () => p.evaluate(() => ({
    phase: (document.getElementById('focusPhase') || {}).textContent || '',
    time: (document.getElementById('focusTime') || {}).textContent || '',
    paused: (document.querySelector('#lpVideo') || {}).paused,
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    rounds: (document.getElementById('focusLabel') || {}).textContent || '',
    long: !!(document.getElementById('focusLong312') || {}).checked
  }));
  const secs = (t) => { const m = /^(\d+):(\d\d)$/.exec(String(t || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : -1; };

  const before = await card();
  assert.match(before.rounds, /Rounds done today: 3$/, 'the three finished rounds are on the card (' + JSON.stringify(before) + ' seeded ' + seeded + ')');
  assert.equal(before.long, true, 'and the long-break box is ticked (' + JSON.stringify(before) + ')');

  // the card's own 500 ms interval drives the round, so the clock goes in before it starts
  await p.clock.install();
  await p.evaluate(() => {
    const chip = [].find.call(document.getElementById('focusChips').children, (b) => /^15 \/ 3/.test(b.textContent));
    if (!chip) throw new Error('the 15 / 3 plan chip is missing');
    chip.click();
    document.getElementById('focusStart').click();
  });
  await p.clock.runFor(1500);
  const fourth = await card();
  assert.match(fourth.phase, /Focus/, 'the fourth round is a focus round (' + JSON.stringify(fourth) + ')');
  assert.ok(secs(fourth.time) >= 890 && secs(fourth.time) <= 900, 'and it is the fifteen minutes the plan picked (' + fourth.time + ')');

  const work = 15 * 60 * 1000;
  await p.clock.fastForward(work + 2000);
  const longBreak = await card();
  assert.match(longBreak.phase, /Long break/, 'the fourth round ends in the long break (' + JSON.stringify(longBreak) + ')');
  assert.ok(secs(longBreak.time) >= 520 && secs(longBreak.time) <= 540,
    'and it is three times the three minutes, not three minutes (' + longBreak.time + ')');
  assert.match(longBreak.toast, /Four rounds done - settle in for a long break\. The video is paused\./, 'and the toast names it (' + longBreak.toast + ')');
  assert.equal(longBreak.paused, true, 'and the video is paused under it (' + JSON.stringify(longBreak) + ')');
  assert.match(longBreak.rounds, /Rounds done today: 4$/, 'and the fourth round was counted (' + longBreak.rounds + ')');

  // the length is asserted, not just the label: eight minutes in an ordinary break would be long over
  await p.clock.fastForward(8 * 60 * 1000);
  const still = await card();
  assert.match(still.phase, /Long break/, 'eight minutes in, the long break is still running (' + JSON.stringify(still) + ')');
  assert.ok(secs(still.time) > 0 && secs(still.time) <= 70, 'with about a minute left (' + still.time + ')');

  await p.clock.fastForward(75 * 1000);
  const after = await card();
  assert.match(after.phase, /Focus/, 'and when it ends the card is back on focus (' + JSON.stringify(after) + ')');
  assert.match(after.toast, /Break over - back to focus\./, 'with the break-over toast (' + after.toast + ')');
  assert.equal(after.paused, false, 'and the video playing again (' + JSON.stringify(after) + ')');
  console.log('MEASURED long break: ' + JSON.stringify({ seeded, longBreak, still, after }));
});
