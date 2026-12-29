// Round 14495 (w5): the captions chip claimed captions a local file cannot show.
// The chip is the YouTube captions module's switch. A file the person opened themselves has no module and, in this
// guard's case, no tracks at all - and one click still turned the chip from "CC off" to "CC on" with aria-pressed
// true. Measured with a local file: v.textTracks.length was 0. The chip says "No captions" on such a file now, stays
// off, and a click leaves both the words and the pressed state alone.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, boot, pick, errors }) => {
  await pick();
  await p.waitForTimeout(500);
  const state = () => p.evaluate(() => {
    const b = document.getElementById('ccBtn'), v = document.getElementById('lpVideo');
    return { text: (b.textContent || '').trim(), pressed: b.getAttribute('aria-pressed'), disabled: b.getAttribute('aria-disabled'), tracks: v.textTracks.length };
  });
  const before = await state();
  assert.equal(before.tracks, 0, 'the file carries no caption tracks (' + JSON.stringify(before) + ')');
  assert.ok(before.text === 'No captions' || before.text === 'CC off', 'it never starts out claiming captions (' + JSON.stringify(before) + ')');
  assert.equal(before.pressed, 'false', 'and reads as off (' + JSON.stringify(before) + ')');
  await p.locator('#ccBtn').click();
  await p.waitForTimeout(400);
  const after = await state();
  assert.equal(after.text, 'No captions', 'a click does not claim captions that cannot appear (' + JSON.stringify(after) + ')');
  assert.equal(after.pressed, 'false', 'and does not press the chip (' + JSON.stringify(after) + ')');
  const said = await p.evaluate(() => ((document.getElementById('vpToast') || document.getElementById('vp-toast-text3391') || {}).textContent || '').trim());
  assert.ok(!/captions on|CC on/i.test(said), 'and nothing announces captions coming on (' + JSON.stringify(said) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS a local file with no tracks reads "No captions", stays off, and a click changes neither');
});
