// Round 8438 (worker 4): nine more disabled controls with no reason - the four channel-intro chips, Block and Allow
// channel, the two quiet-hours selects, and the seek-history placeholder. Each names the step that turns it on.
// Not reached: sentences that need a loaded YouTube video (an already-listed channel) or quiet hours switched on.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1500);
  const CH = 'Load a YouTube video first - its channel is not known yet.';
  const read = (sel, idx) => p.evaluate(([s, i]) => {
    const el = document.querySelectorAll(s)[i];
    if (!el) return { missing: true };
    const ref = el.getAttribute('aria-describedby') || '';
    const line = ref ? document.getElementById(ref) : null;
    return { disabled: !!el.disabled, ref, said: line ? (line.textContent || '').trim() : '' };
  }, [sel, idx]);
  const cases = [
    ['#chIntroChips280 button', 0, null], // Off: active, but disabled with no channel
    ['#chIntroChips280 button', 1, CH], ['#chIntroChips280 button', 2, CH], ['#chIntroChips280 button', 3, CH],
    ['#blockAdd271', 0, CH], ['#allowAdd290', 0, CH],
    ['#quietFrom293', 0, 'Turn quiet hours on first.'], ['#quietTo293', 0, 'Turn quiet hours on first.'],
    ['#seekHistNone3351', 0, 'Jump somewhere in the video first.']
  ];
  for (const [sel, idx, want] of cases) {
    const m = await read(sel, idx);
    assert.ok(!m.missing, sel + '[' + idx + '] exists');
    assert.equal(m.disabled, true, sel + '[' + idx + '] is off on a fresh page');
    assert.ok(/^why-/.test(m.ref), sel + '[' + idx + '] points at a reason line (' + (m.ref || 'none') + ')');
    assert.equal(m.said, want || CH, sel + '[' + idx + '] says "' + (want || CH) + '", got "' + m.said + '"');
  }
  assert.deepEqual(errors, [], 'no page errors: ' + errors.join(' | '));
  console.log('PASS round 8438: channel-intro chips, Block and Allow channel, the quiet-hours selects and the seek-history placeholder each name their step');
});
