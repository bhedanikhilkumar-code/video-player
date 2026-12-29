// Round 10722 (w12, timers lane): the sleep timer's "Repeat {n} min" chip exists for the moment after a timer ends -
// it is hidden while one runs and offered when none does, and one tap arms the same length again. The finish path
// writes its sentence straight into the label instead of going through sleepRender, so the chips that render touches
// were left as the countdown last painted them: round 9810 took +10 and -10 away on that path, and the repeat chip was
// never put up. A chip that only appears after the timer ends was therefore never offered at all.
// Measured on the tip: a one-minute timer run out to its end says it finished and the repeat chip is still hidden.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round10722-the-repeat-chip-appears-when-the-timer-ends.browser.cjs
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

run(async ({ p, boot }) => {
  await boot();
  await p.clock.install();
  const state = () => p.evaluate(() => {
    const chip = document.getElementById('sleepRepeat');
    return {
      hidden: chip ? chip.hidden : null,
      text: chip ? (chip.textContent || '').trim() : '',
      label: (document.getElementById('sleepLabel') || {}).textContent || ''
    };
  });

  await p.evaluate(() => {
    document.getElementById('sleepMinutes').value = '1';
    document.getElementById('sleepStart').click();
  });
  await p.clock.runFor(1200);
  const running = await state();
  assert.match(running.label, /Pauses in 0:5\d/, 'the one-minute timer is running (' + running.label + ')');
  assert.equal(running.hidden, true, 'and the repeat chip is away while a timer runs (' + JSON.stringify(running) + ')');

  await p.clock.runFor(61000);
  const ended = await state();
  assert.match(ended.label, /finished|Stopped/i, 'the timer says it finished (' + ended.label + ')');
  assert.equal(ended.hidden, false, 'and the repeat chip is offered once it has (' + JSON.stringify(ended) + ')');
  assert.match(ended.text, /Repeat 1 min/, 'naming the length it will arm (' + ended.text + ')');

  await p.evaluate(() => document.getElementById('sleepRepeat').click());
  await p.clock.runFor(1200);
  const again = await state();
  assert.match(again.label, /Pauses in 0:5\d/, 'and one tap arms the same minute again (' + again.label + ')');
  assert.equal(again.hidden, true, 'and the chip goes away with the timer it re-armed (' + JSON.stringify(again) + ')');

  console.log('PASS the repeat chip is offered when the timer ends and arms the same length again');
});
