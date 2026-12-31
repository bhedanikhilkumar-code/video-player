// Round 8430 (worker 4): circuit exchange (Export, Add previewed), circuit preset Save and loop library Clear are the
// next silent disabled controls. Each names its own step, and the sentence goes away once the control is usable.
// Not reached: the "Stop the circuit first.", "Every previewed circuit is already saved." and 20-presets sentences,
// which need a running circuit, an imported file and twenty saved presets.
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
    ['ceExport422', 'Save a circuit preset first.'],
    ['ceAdd422', 'Preview a circuit file first.'],
    ['circuitPresetSave421', 'Add a loop to the circuit first.'],
    ['loopClear419', 'Type a search or pick a video first.']
  ];
  for (const [id, want] of cases) {
    const m = await read(id);
    assert.ok(!m.missing, '#' + id + ' exists');
    assert.equal(m.disabled, true, '#' + id + ' is off on a fresh page');
    assert.ok(/^why-/.test(m.ref), '#' + id + ' points at a reason line (' + (m.ref || 'none') + ')');
    assert.equal(m.said, want, '#' + id + ' says "' + want + '", got "' + m.said + '"');
  }
  // Typing a search makes Clear usable and takes the reason away; emptying it brings the reason back.
  await p.evaluate(() => { const i = document.getElementById('loopSearch419'); i.value = 'x'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.waitForTimeout(300);
  const on = await read('loopClear419');
  assert.equal(on.disabled, false, 'Clear is usable once there is a search');
  assert.ok(!/^why-/.test(on.ref), 'and carries no reason (' + on.ref + ')');
  await p.evaluate(() => document.getElementById('loopClear419').click());
  await p.waitForTimeout(300);
  const off = await read('loopClear419');
  assert.equal(off.disabled, true, 'Clear is off again after clearing');
  assert.equal(off.said, 'Type a search or pick a video first.', 'and says why again, got "' + off.said + '"');
  assert.deepEqual(errors, [], 'no page errors: ' + errors.join(' | '));
  console.log('PASS round 8430: circuit Export, Add previewed, preset Save and loop library Clear each name their own step and drop it once usable');
});
