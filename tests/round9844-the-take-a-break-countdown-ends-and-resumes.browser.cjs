// Round 9844 (timers lane): the take-a-break card's other exit - the countdown reaching zero.
// The card's own comment promises two ways back: the "I'm back" chip, or the countdown's end, and it "resumes play
// only if it was playing when the break began". The chip was driven in round 9840's lane work; the countdown's end
// had never been measured. Measured on the tip by waiting a real minute: the card closed itself at 0:00, the device
// file resumed by itself, and the app said "Break over - welcome back!". Nothing was false, so this round is the guard
// for it rather than a fix.
// How the minute is reached without waiting for it: the card's countdown reads Date.now() on every one-second tick, so
// the test opens a one-minute card and steps Date.now past its end inside one synchronous evaluate. The page's own
// tick then closes the card, which is the same code path a person reaches by waiting.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round9844-the-take-a-break-countdown-ends-and-resumes.browser.cjs
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

run(async ({ p, boot, pick, files }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const state = () => p.evaluate(() => {
    const c = document.getElementById('vpBreak');
    const t = document.getElementById('vpToast');
    return {
      card: !!c,
      h3: c ? c.querySelector('h3').textContent : null,
      paused: document.querySelector('#lpVideo').paused,
      toast: (t ? t.textContent : '').replace(/\s+/g, ' ').trim(),
    };
  });

  await boot();
  await pick([files[0]]);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 2; v.play(); });
  await p.waitForTimeout(800);
  assert.equal((await state()).paused, false, 'the file is playing before the break');

  await p.evaluate(() => document.getElementById('takeBreakBtn301').click());
  await p.waitForTimeout(400);
  await p.fill('.vp-ask-in', '1');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(1200);
  const opened = await state();
  assert.equal(opened.card, true, 'the rest card is up (' + JSON.stringify(opened) + ')');
  assert.match(opened.h3, /^Break time - 0:5\d$/, 'and counts the minute down (' + opened.h3 + ')');
  assert.equal(opened.paused, true, 'the file the card paused is paused');

  // step past the end of the minute; the card's own tick closes it
  await p.evaluate(() => {
    const real = Date.now;
    const ahead = real() + 61000;
    Date.now = () => ahead;
  });
  await p.waitForFunction(() => !document.getElementById('vpBreak'), null, { timeout: 8000 });
  await p.waitForTimeout(400);
  const ended = await state();
  assert.equal(ended.card, false, 'the card closes itself at the end of the minute (' + JSON.stringify(ended) + ')');
  assert.equal(ended.paused, false, 'and the file carries on by itself, as the card promised');
  assert.ok(/Break over - welcome back!/.test(ended.toast), 'and says so (' + ended.toast + ')');
  console.log('PASS the take-a-break countdown ends on its own, resumes what it paused, and says the person is welcome back');
});
