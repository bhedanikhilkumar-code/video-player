// Round 8435 (worker 4): the note card's Revert edits and the play range card's Clear range are off with no reason.
// Both are off while no video is loaded, and each has a second reason once one is (nothing edited yet; no range set).
// Not reached: the second reasons, which need a loaded video; the first is what a fresh page can show.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);
  for (const id of ['noteRevertBtn', 'rangeClear268']) {
    const m = await p.evaluate((i) => {
      const el = document.getElementById(i);
      if (!el) return { missing: true };
      const ref = el.getAttribute('aria-describedby') || '';
      const line = ref ? document.getElementById(ref) : null;
      return { disabled: !!el.disabled, ref, said: line ? (line.textContent || '').trim() : '' };
    }, id);
    assert.ok(!m.missing, '#' + id + ' exists');
    assert.equal(m.disabled, true, '#' + id + ' is off with no video');
    assert.ok(/^why-/.test(m.ref), '#' + id + ' points at a reason line (' + (m.ref || 'none') + ')');
    assert.equal(m.said, 'Load a video first.', '#' + id + ' says what to do, got "' + m.said + '"');
  }
  assert.deepEqual(errors, [], 'no page errors: ' + errors.join(' | '));
  console.log('PASS round 8435: Revert edits and Clear range say to load a video first while none is loaded');
});
