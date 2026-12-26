// Round 10728 (w12, timers lane): pressing "Take a break" with nothing playing answers "Nothing is playing to pause -
// the rest card still counts down." That is two promises in one line: the card appears anyway, and it counts the whole
// break down and ends by itself rather than sitting there. Nothing measured the case the sentence exists for.
// Measured on the tip with nothing loaded: the chip, a one-minute answer, the sentence, the card counting from 01:00,
// and at the end of the minute the card gone with "Break over - welcome back!" and nothing started playing.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round10728-a-rest-with-nothing-playing-still-counts-down.browser.cjs
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

run(async ({ p, boot }) => {
  await boot();
  await p.clock.install();
  const state = () => p.evaluate(() => {
    const card = document.getElementById('vpBreak');
    const v = document.querySelector('#lpVideo');
    return {
      up: !!card,
      head: card ? (card.querySelector('h3') || {}).textContent || '' : '',
      toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
      playing: !!(v && !v.hidden && !v.paused && !v.ended)
    };
  });

  await p.evaluate(() => document.getElementById('takeBreakBtn301').click());
  await p.waitForFunction(() => !!document.getElementById('vpAskBg'), null, { timeout: 8000 });
  await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    bg.querySelector('.vp-ask-in').value = '1';
    const ok = [].find.call(bg.querySelectorAll('.vp-ask-row .chip'), (b) => !/^Cancel$/.test(b.textContent.trim()));
    ok.click();
  });
  await p.waitForTimeout(400);

  let heard = '';
  for (let i = 0; i < 24; i++) {
    heard = (await state()).toast;
    if (/Nothing is playing to pause/.test(heard)) break;
    await p.clock.runFor(250);
    await p.waitForTimeout(40);
  }
  assert.match(heard, /Nothing is playing to pause - the rest card still counts down\./, 'the chip says what it found (' + heard + ')');

  const start = await state();
  assert.equal(start.up, true, 'the rest card is up anyway (' + JSON.stringify(start) + ')');
  assert.match(start.head, /Break time - 0:5\d|Break time - 1:00/, 'and it counts the minute down (' + start.head + ')');
  assert.equal(start.playing, false, 'and nothing is playing under it');

  await p.clock.runFor(62000);
  const after = await state();
  assert.equal(after.up, false, 'the card goes when the minute is up (' + JSON.stringify(after) + ')');
  let back = '';
  for (let i = 0; i < 24; i++) {
    back = (await state()).toast;
    if (/Break over - welcome back/.test(back)) break;
    await p.clock.runFor(250);
    await p.waitForTimeout(40);
  }
  assert.match(back, /Break over - welcome back!/, 'and it says the break is over (' + back + ')');
  assert.equal((await state()).playing, false, 'and it did not start anything (' + JSON.stringify(await state()) + ')');

  console.log('PASS a rest with nothing playing still counts down and ends by itself');
});
