// Round 8439 (worker 4): the four percent-jump chips and the note microphone are off with no reason. All five are off
// until a video is loaded, and the page already has the sentence for the rest of the notes card: "Load a video first."
// The microphone joins that card's declaration; the chips get their own, since they live in the transport row.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1500);
  const read = (sel, idx) => p.evaluate(([s, i]) => {
    const el = document.querySelectorAll(s)[i];
    if (!el) return { missing: true };
    const ref = el.getAttribute('aria-describedby') || '';
    const line = ref ? document.getElementById(ref) : null;
    return { disabled: !!el.disabled, ref, said: line ? (line.textContent || '').trim() : '' };
  }, [sel, idx]);
  for (const [sel, idx] of [['.pct-chip', 0], ['.pct-chip', 1], ['.pct-chip', 2], ['.pct-chip', 3], ['#noteMicBtn', 0]]) {
    const m = await read(sel, idx);
    assert.ok(!m.missing, sel + '[' + idx + '] exists');
    assert.equal(m.disabled, true, sel + '[' + idx + '] is off with no video');
    assert.ok(/^why-/.test(m.ref), sel + '[' + idx + '] points at a reason line (' + (m.ref || 'none') + ')');
    assert.equal(m.said, 'Load a video first.', sel + '[' + idx + '] says what to do, got "' + m.said + '"');
  }
  assert.deepEqual(errors, [], 'no page errors: ' + errors.join(' | '));
  console.log('PASS round 8439: the percent-jump chips and the note microphone say to load a video first');
});
