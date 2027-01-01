// Round 8437 (worker 4): the three YouTube-only chips in the player row - Highlight, Loop highlight and Chapters - are
// off with no reason. All three are off until a YouTube video (an 11-character id) is loaded, and the two highlight
// chips are also off while their lookup runs. Each now names the step.
// Not reached: the lookup-in-progress sentence, which needs a YouTube video and the network.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1500);
  for (const id of ['hiBtn306', 'hiLoopBtn308', 'chapBtn306']) {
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
    assert.equal(m.said, 'Load a YouTube video first.', '#' + id + ' says what to do, got "' + m.said + '"');
  }
  assert.deepEqual(errors, [], 'no page errors: ' + errors.join(' | '));
  console.log('PASS round 8437: Highlight, Loop highlight and Chapters say to load a YouTube video first while none is loaded');
});
