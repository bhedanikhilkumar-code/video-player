// Round 10720 (w12, timers lane): "Take a break" asks "Break time" with 2 in the box, and the rest card counts down
// what was asked for. Any answer other than 1, 2 or 5 was read and then thrown away: `if ([1, 2, 5].indexOf(n) < 0)
// n = 2` opened a two-minute card over a person who had typed ten, without a word. A number typed into a box is the
// person's, and a timer that quietly takes a different one is the same class as a sentence over a write that did not
// happen.
// Measured on the tip with a local file playing: tapping the chip, typing 10 and answering opens a card reading
// "Break time - 2:00". The card must count the ten minutes it was given.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round10720-the-break-takes-the-minutes-it-was-given.browser.cjs
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

run(async ({ p, boot, pick, files }) => {
  await boot();
  await pick([files[0]]);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 2; v.play(); });
  await p.waitForTimeout(800);

  await p.evaluate(() => document.getElementById('takeBreakBtn301').click());
  await p.waitForFunction(() => !!document.getElementById('vpAskBg'), null, { timeout: 8000 });
  const box = await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    const input = bg.querySelector('.vp-ask-in');
    return { there: !!input, value: input ? input.value : null };
  });
  assert.equal(box.there, true, 'the chip asks how long the break is');
  assert.equal(box.value, '2', 'and offers two minutes (' + box.value + ')');

  const secs = (t) => { const m = /(\d+):(\d\d)/.exec(String(t || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : -1; };
  const heading = () => p.evaluate(() => {
    const card = document.getElementById('vpBreak');
    return card ? (card.querySelector('h3') || {}).textContent || '' : '';
  });

  for (const [typed, want] of [['10', 600], ['5', 300], ['1', 60]]) {
    await p.evaluate((t) => {
      const bg = document.getElementById('vpAskBg');
      bg.querySelector('.vp-ask-in').value = t;
      const ok = [].find.call(bg.querySelectorAll('.vp-ask-row .chip'), (b) => !/^Cancel$/.test(b.textContent.trim()));
      ok.click();
    }, typed);
    await p.waitForTimeout(400);
    const head = await heading();
    assert.ok(Math.abs(secs(head) - want) <= 2, 'a break of ' + typed + ' minutes counts ' + want + 's, not ' + secs(head) + 's (' + head + ')');
    // clear the card for the next answer: the chip opens a fresh card over the old one
    await p.evaluate(() => { const b = document.getElementById('takeBreakBack301'); if (b) b.click(); });
    await p.waitForTimeout(200);
    await p.evaluate(() => document.getElementById('takeBreakBtn301').click());
    await p.waitForFunction(() => !!document.getElementById('vpAskBg'), null, { timeout: 8000 });
  }

  // and the ceiling is the one the sleep timer already refuses, said out loud rather than a silent drop back to two
  await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    bg.querySelector('.vp-ask-in').value = '999';
    const ok = [].find.call(bg.querySelectorAll('.vp-ask-row .chip'), (b) => !/^Cancel$/.test(b.textContent.trim()));
    ok.click();
  });
  await p.waitForTimeout(400);
  assert.ok(Math.abs(secs(await heading()) - 720 * 60) <= 2, 'a break longer than twelve hours opens the twelve it will run (' + await heading() + ')');
  // the toast slot is shared - the chip's own "Paused for your break." can still be speaking - so the sentence is
  // waited for rather than read once
  let said = '';
  for (let i = 0; i < 32; i++) {
    said = await p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim());
    if (/The timer can't run longer than 12 hours\./.test(said)) break;
    await p.waitForTimeout(300);
  }
  assert.match(said, /The timer can't run longer than 12 hours\./, 'and says the limit in the words the sleep timer uses (' + said + ')');

  console.log('PASS the rest card counts the minutes it was given, not two');
});
