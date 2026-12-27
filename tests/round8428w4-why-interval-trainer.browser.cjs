// Round 8428 (worker 4): the interval trainer's Skip and Reset are the next two disabled controls in the player cards
// that say nothing about why.
//
// Both are off until Start has built a plan from the four fields, and Skip is off again once every round is done - the
// state the card's own stage line calls "Intervals complete". Each now names the step that would enable it, in the
// card's own words, and the reason goes away the moment the control is usable.
//
// Before this round neither carried an aria-describedby at all, so the first assertion below fails on the tree it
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

  const IDLE = 'Press Start first.';
  const DONE = 'Intervals complete - press Start to run them again.';

  // 1. Both are off before a plan exists, and each says what would turn it on.
  for (const id of ['ivSkip419', 'ivReset419']) {
    const m = await read(id);
    assert.ok(!m.missing, '#' + id + ' exists');
    assert.equal(m.disabled, true, '#' + id + ' is off before Start has built a plan');
    assert.ok(/^why-/.test(m.ref), '#' + id + ' points at a reason line (' + (m.ref || 'none') + ')');
    assert.equal(m.said, IDLE, '#' + id + ' says "' + IDLE + '", got "' + m.said + '"');
  }

  // 2. A one-round, five-second plan runs out in about six seconds, which is the only way to reach the state where
  //    Skip is off for the other reason. The fields are set the way a person would set them.
  await p.evaluate(() => {
    const set = (id, v) => { const el = document.getElementById(id); el.value = String(v); el.dispatchEvent(new Event('input', { bubbles: true })); };
    set('ivWork419', 5); set('ivRest419', 0); set('ivPrepare419', 0); set('ivRounds419', 1);
  });
  await p.evaluate(() => document.getElementById('ivGo419').click());
  await p.waitForTimeout(300);

  // 3. A running plan makes both usable, and takes the reason away with it.
  for (const id of ['ivSkip419', 'ivReset419']) {
    const m = await read(id);
    assert.equal(m.disabled, false, '#' + id + ' is usable once a plan is running');
    assert.ok(!/^why-/.test(m.ref), '#' + id + ' stops pointing at a reason once it is usable (' + m.ref + ')');
  }

  // 4. When the rounds run out, Skip says why it is off in the words the card's stage line uses, and Reset stays
  //    usable - the two controls answer differently in the same state.
  await p.waitForTimeout(6500);
  const stage = await p.evaluate(() => (document.getElementById('ivStage419').textContent || '').trim());
  assert.match(stage, /Intervals complete/, 'the card reached the finished state (' + stage + ')');
  const skip = await read('ivSkip419');
  assert.equal(skip.disabled, true, 'Skip is off once every round is done');
  assert.equal(skip.said, DONE, 'Skip says why, got "' + skip.said + '"');
  const reset = await read('ivReset419');
  assert.equal(reset.disabled, false, 'Reset is still usable after the last round');
  assert.ok(!/^why-/.test(reset.ref), 'and carries no reason (' + reset.ref + ')');

  // 5. Resetting returns the card to the idle state, and both reasons come back.
  await p.evaluate(() => document.getElementById('ivReset419').click());
  await p.waitForTimeout(250);
  const back = await read('ivSkip419');
  assert.equal(back.disabled, true, 'Skip is off again after a reset');
  assert.equal(back.said, IDLE, 'and says why again, got "' + back.said + '"');

  assert.deepEqual(errors, [], 'no page errors: ' + errors.join(' | '));
  console.log('PASS round 8428: the interval trainer\'s Skip and Reset name the step that would enable them, Skip says the rounds are finished when they are, and both drop the reason the moment they are usable');
});
