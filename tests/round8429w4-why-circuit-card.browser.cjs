// Round 8429 (worker 4): the practice circuit card's four controls are the next silent disabled controls in the
// player cards.
//
// On a fresh profile all four are off, for three different reasons: there is nothing to start or clear yet, there is
// no saved loop to add, and Next only exists while a circuit is running. Each now says which one it is, and the
// sentence goes away the moment the control is usable.
//
// What this test does not reach: the "Stop the circuit first." branch. A circuit cannot hold without a video - the
// card stops itself when the range is outside the current video - so the running state is declared but not exercised
// here. Everything the fresh page can show is asserted.
//
// Before this round none of the four carried an aria-describedby, so the first assertion below fails on the tree it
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

  const cases = [
    ['circuitAdd421', 'Save a loop for this item first.'],
    ['circuitGo421', 'Add a loop first.'],
    ['circuitNext421', 'Start the circuit first.'],
    ['circuitClear421', 'Add a loop first.']
  ];
  for (const [id, want] of cases) {
    const m = await read(id);
    assert.ok(!m.missing, '#' + id + ' exists');
    assert.equal(m.disabled, true, '#' + id + ' is off on a fresh page');
    assert.ok(/^why-/.test(m.ref), '#' + id + ' points at a reason line (' + (m.ref || 'none') + ')');
    assert.equal(m.said, want, '#' + id + ' says "' + want + '", got "' + m.said + '"');
  }

  // The card says the same thing in its own words where it already has them: the empty list line names the step, and
  // the reason on the buttons has to agree with it rather than invent a second way to say it.
  const empty = await p.evaluate(() => {
    const row = document.querySelector('#circuitRows421 li');
    return row ? (row.textContent || '').trim() : '';
  });
  assert.match(empty, /No circuit yet/, 'the card still shows its own empty line (' + empty + ')');

  assert.deepEqual(errors, [], 'no page errors: ' + errors.join(' | '));
  console.log('PASS round 8429: the practice circuit card\'s four controls name the step that would enable them, each with the reason that belongs to it rather than one sentence for the card');
});
