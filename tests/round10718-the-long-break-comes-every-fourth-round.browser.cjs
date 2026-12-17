// Round 10718 (w12, timers lane): the Focus card's checkbox promises "Long break every 4 rounds (3x longer)" and the
// row's own comment says the fourth round's break runs three times the picked break length and the ring says so.
// Nothing measured the fourth round: the shortest plan is 15/3, so reaching it means sixty-nine minutes of clock.
// Measured on the tip with the 15/3 plan and a local file playing: rounds one to three break for 3 minutes and say
// "Break", the fourth round's break says "Long break" and starts at 09:00, the toast names the long break, the video
// is paused under it, and when it ends the card is back on "Focus".
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round10718-the-long-break-comes-every-fourth-round.browser.cjs
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

run(async ({ p, boot, pick, files }) => {
  await boot();
  await pick([files[0]]);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 2; v.play(); });
  await p.waitForTimeout(800);

  // the card's own 500 ms interval drives the rounds, so the clock goes in before the first round starts
  await p.clock.install();
  await p.evaluate(() => {
    const long = document.getElementById('focusLong312');
    if (long && !long.checked) long.click();
    const chip = [].find.call(document.getElementById('focusChips').children, (b) => /^15 \/ 3/.test(b.textContent));
    if (!chip) throw new Error('the 15 / 3 plan chip is missing');
    chip.click();
    document.getElementById('focusStart').click();
  });
  await p.clock.runFor(1500);

  const card = () => p.evaluate(() => ({
    phase: (document.getElementById('focusPhase') || {}).textContent || '',
    time: (document.getElementById('focusTime') || {}).textContent || '',
    paused: (document.querySelector('#lpVideo') || {}).paused,
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    rounds: (document.getElementById('focusLabel') || {}).textContent || ''
  }));

  const secs = (t) => { const m = /^(\d+):(\d\d)$/.exec(String(t || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : -1; };
  const work = 15 * 60 * 1000, shortBreak = 3 * 60 * 1000;
  const first = await card();
  assert.match(first.phase, /Focus/, 'round one is a focus round (' + JSON.stringify(first) + ')');

  for (let r = 1; r <= 3; r++) {
    await p.clock.runFor(work + 1200);
    const onBreak = await card();
    assert.match(onBreak.phase, /^Break$/, 'round ' + r + ' ends in an ordinary break (' + JSON.stringify(onBreak) + ')');
    assert.ok(secs(onBreak.time) >= 170 && secs(onBreak.time) <= 180,
      'and it is the three minutes the plan picked, read a moment in (' + onBreak.time + ')');
    await p.clock.runFor(shortBreak + 1200);
  }

  const fourth = await card();
  assert.match(fourth.phase, /Focus/, 'the fourth round is a focus round again (' + JSON.stringify(fourth) + ')');
  await p.clock.runFor(work + 1200);
  const longBreak = await card();
  assert.match(longBreak.phase, /Long break/, 'the fourth round ends in the long break (' + JSON.stringify(longBreak) + ')');
  assert.ok(secs(longBreak.time) >= 520 && secs(longBreak.time) <= 540,
    'and it is three times the three minutes, not three minutes (' + longBreak.time + ')');
  assert.match(longBreak.toast, /Four rounds done - settle in for a long break\. The video is paused\./, 'and the toast names it (' + longBreak.toast + ')');
  assert.equal(longBreak.paused, true, 'and the video is paused under it (' + JSON.stringify(longBreak) + ')');

  await p.clock.runFor(9 * 60 * 1000 + 1500);
  const back = await card();
  assert.match(back.phase, /Focus/, 'and the long break ends back on a focus round (' + JSON.stringify(back) + ')');

  console.log('PASS the long break comes every fourth round and runs three times the break it picked');
});
