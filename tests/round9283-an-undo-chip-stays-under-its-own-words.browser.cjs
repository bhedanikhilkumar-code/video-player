// Round 9283: an Undo chip stays under its own words.
//
// Round 165 carried a live Undo chip onto whatever note came next, so the chip stayed reachable - but it stayed
// under words it does not describe. Measured on the round 9281 tree: an Undo that restores a list, then a help note
// 200ms later, and the screen read "A help note that must wait" with an "Undo (Alt+Z)" chip under it. A button that
// lies is worse than a button that is ten seconds late, so this reverses round 165 on purpose: a note carrying a
// live Undo keeps the screen for its own time and the new note waits its turn, and a chip never outlives its note.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const read = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    const chip = t ? t.querySelector('.vp-undo') : null;
    return {
      text: t ? (t.textContent || '').trim() : '',
      shown: !!(t && t.classList.contains('show')),
      chips: t ? t.querySelectorAll('.vp-undo').length : 0,
      chipLabel: chip ? (chip.getAttribute('aria-label') || chip.textContent || '').trim() : '',
    };
  });

  // 1. an Undo note holds the screen, and the note behind it waits.
  await p.evaluate(() => { window.vpToastUndo('Cleared the list', function () {}, 'List restored'); });
  await p.waitForTimeout(150);
  const undoUp = await read();
  assert.equal(undoUp.chips, 1, 'the Undo note carries its chip (' + JSON.stringify(undoUp) + ')');
  assert.match(undoUp.text, /Cleared the list/, 'and its own words');

  await p.evaluate(() => { window.toast('Audio, 1x', 1500, { kind: 'help' }); });
  await p.waitForTimeout(300);
  const afterOther = await read();
  assert.match(afterOther.text, /Cleared the list/, 'the Undo note is not cut by the note behind it (' + JSON.stringify(afterOther.text) + ')');
  assert.equal(afterOther.chips, 1, 'and still carries its own chip');
  assert.match(afterOther.chipLabel, /Undo/i, 'whose words are the Undo\'s, not the other note\'s (' + JSON.stringify(afterOther.chipLabel) + ')');

  // 2. when the Undo note finally goes, the note that waited paints and has no chip of its own.
  await p.waitForFunction(() => !document.getElementById('vpToast').classList.contains('show'), null, { timeout: 15000 });
  await p.waitForTimeout(400);
  const later = await read();
  assert.match(later.text, /Audio, 1x/, 'the note that waited paints after the Undo note goes (' + JSON.stringify(later.text) + ')');
  assert.equal(later.chips, 0, 'and carries no chip it did not create (' + JSON.stringify(later) + ')');

  console.log('PASS an Undo note holds the screen with its own chip, and no chip outlives its note');
});
