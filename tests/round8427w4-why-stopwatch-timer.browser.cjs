// Round 8427 (worker 4): the stopwatch and the countdown timer are the next two cards whose disabled controls say
// nothing about why.
//
// The stopwatch's Lap and Reset are off exactly while it is idle, and starting it enables both. The countdown's Reset
// and Repeat are off for two different reasons: nothing has been started yet, or a timer is running and Repeat would
// restart it under the person's feet. Each now names the step that would enable it, and the reason goes away the
// moment the control is usable - which is the half a fixed sentence would get wrong.
//
// Before this round all four carried no aria-describedby at all, so the first assertion below fails on the tree it
// fixes.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);

  const read = (id) => p.evaluate((i) => {
    const el = document.getElementById(i);
    if (!el) return { missing: true };
    const ref = el.getAttribute('aria-describedby') || '';
    const line = ref ? document.getElementById(ref) : null;
    return { disabled: !!el.disabled, ref, said: line ? (line.textContent || '').trim() : '' };
  }, id);

  const SW = 'Start the stopwatch first.';
  const T_START = 'Start the timer first.';
  const T_PAUSE = 'Pause the timer first.';

  // 1. Both pairs are off on a fresh page, and each one says what would turn it on.
  for (const [id, want] of [['swLap417', SW], ['swReset417', SW], ['tmReset418', T_START], ['tmAgain418', T_START]]) {
    const m = await read(id);
    assert.ok(!m.missing, '#' + id + ' exists');
    assert.equal(m.disabled, true, '#' + id + ' is off before anything has run');
    assert.ok(/^why-/.test(m.ref), '#' + id + ' points at a reason line (' + (m.ref || 'none') + ')');
    assert.equal(m.said, want, '#' + id + ' says "' + want + '", got "' + m.said + '"');
  }

  // 2. Starting the stopwatch enables both of its controls and takes the reason away with them.
  await p.evaluate(() => document.getElementById('swGo417').click());
  await p.waitForTimeout(250);
  for (const id of ['swLap417', 'swReset417']) {
    const m = await read(id);
    assert.equal(m.disabled, false, '#' + id + ' is usable once the stopwatch runs');
    assert.ok(!/^why-/.test(m.ref), '#' + id + ' stops pointing at a reason once it is usable (' + m.ref + ')');
  }
  await p.evaluate(() => document.getElementById('swGo417').click());
  await p.waitForTimeout(150);
  await p.evaluate(() => document.getElementById('swReset417').click());
  await p.waitForTimeout(250);
  const back = await read('swLap417');
  assert.equal(back.disabled, true, 'Lap is off again after a reset');
  assert.equal(back.said, SW, 'and it says why again, got "' + back.said + '"');

  // 3. The countdown's two controls answer differently in the same state: a running timer makes Reset usable and
  //    makes Repeat say it has to be paused first.
  await p.evaluate(() => document.querySelectorAll('#tmChips418 button')[0].click());
  await p.waitForTimeout(300);
  const again = await read('tmAgain418');
  assert.equal(again.disabled, true, 'Repeat is off while the timer runs');
  assert.equal(again.said, T_PAUSE, 'Repeat says the timer has to be paused first, got "' + again.said + '"');
  const reset = await read('tmReset418');
  assert.equal(reset.disabled, false, 'Reset is usable once the timer runs');
  assert.ok(!/^why-/.test(reset.ref), 'Reset stops pointing at a reason once it is usable (' + reset.ref + ')');

  // 4. A reset leaves the last duration in hand, so Repeat becomes usable and says nothing - the reason tracks the
  //    state in both directions rather than being written once.
  await p.evaluate(() => document.getElementById('tmReset418').click());
  await p.waitForTimeout(300);
  const after = await read('tmAgain418');
  assert.equal(after.disabled, false, 'Repeat is usable after a reset, because the last duration is still there');
  assert.ok(!/^why-/.test(after.ref), 'and it carries no reason (' + after.ref + ')');
  const resetBack = await read('tmReset418');
  assert.equal(resetBack.disabled, true, 'Reset is off again after a reset');
  assert.equal(resetBack.said, T_START, 'and says why, got "' + resetBack.said + '"');

  assert.deepEqual(errors, [], 'no page errors: ' + errors.join(' | '));
  console.log('PASS round 8427: the stopwatch\'s Lap and Reset and the countdown\'s Reset and Repeat name the step that would enable them, and drop the reason the moment they are usable');
});
