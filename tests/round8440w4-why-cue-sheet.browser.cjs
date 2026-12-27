// Round 8440 (worker 4): the YouTube cue-sheet card's seven disabled controls say why. This is the last of the silent
// disabled controls in the player cards, so the ratchet in round 8413 becomes an equality with 0.
// Fresh page, no video: Use current time, Add cue and Save sheet need a YouTube video; Arm needs one too (and then a cue);
// Disarm needs armed cues; Clear needs a cue; Delete saved sheet needs a video. Not reached: the sentences that need
// a loaded YouTube video (Arm with no cues, Arm already armed, Delete with no saved sheet).
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1500);
  const LOAD = 'Load a YouTube video first.';
  const cases = [
    ['ycNow514', LOAD], ['ycAdd514', LOAD], ['ycSave514', LOAD], ['ycArm514', LOAD], ['ycDelSheet514', LOAD],
    ['ycStop514', 'Arm the cues first.'], ['ycClear514', 'Add a cue first.']
  ];
  for (const [id, want] of cases) {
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
    assert.equal(m.said, want, '#' + id + ' says "' + want + '", got "' + m.said + '"');
  }
  assert.deepEqual(errors, [], 'no page errors: ' + errors.join(' | '));
  console.log('PASS round 8440: the YouTube cue-sheet card\'s seven disabled controls each name their step');
});
