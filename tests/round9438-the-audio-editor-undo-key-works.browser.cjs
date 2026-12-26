// Round 9438: the live half of round 9437's row - Ctrl + Z really undoes a change in the audio excerpt editor.
//
// 9437 added a row to the Keyboard shortcuts list saying Ctrl + Z / Ctrl + Shift + Z undo and redo in the audio
// excerpt editor, read from the editor's own keydown handler. A row that names a key nobody has pressed is exactly
// what round 9436's guard is for, so this drives the editor with a real device file and presses the key.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });

  // A device file gives the excerpt editor something to work on.
  await p.setInputFiles('#lpFile', require('node:path').join(__dirname, 'round9377-three-second-silence.mp4'));
  await p.waitForTimeout(2500);
  await p.evaluate(() => {
    const box = document.getElementById('audioExcerpt549');
    if (box && box.tagName === 'DETAILS') box.open = true;
  });
  await p.waitForTimeout(400);

  const state = () => p.evaluate(() => ({
    start: (document.getElementById('exStart549') || {}).value,
    end: (document.getElementById('exEnd549') || {}).value,
    undo: !(document.getElementById('exUndo830') || {}).disabled,
    redo: !(document.getElementById('exRedo831') || {}).disabled
  }));

  const begin = await state();
  assert.equal(begin.undo, false, 'nothing to undo before an edit: ' + JSON.stringify(begin));

  // Two range edits, the way a person types them.
  await p.evaluate(() => {
    const set = (id, v) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
    set('exStart549', '1');
    set('exEnd549', '2');
  });
  await p.waitForTimeout(400);
  const edited = await state();
  assert.equal(edited.undo, true, 'the edit gives the editor something to undo: ' + JSON.stringify(edited));
  assert.equal(edited.redo, false, 'and nothing to redo yet: ' + JSON.stringify(edited));

  // The row's key: Ctrl + Z with the focus in the editor.
  // The editor's own handler leaves the keys to a text field, so the focus goes to the box itself - which is where a
  // person is after typing a range and tapping the card.
  await p.evaluate(() => {
    const el = document.getElementById('exStart549');
    if (el && el.blur) el.blur();
    const box = document.getElementById('audioExcerpt549');
    if (box) { box.setAttribute('tabindex', '-1'); box.focus(); }
  });
  await p.keyboard.press('Control+z');
  await p.waitForTimeout(500);
  const undone = await state();
  assert.equal(undone.redo, true, 'Ctrl + Z undoes the last edit, so redo becomes possible: ' + JSON.stringify(undone));
  assert.notDeepEqual([undone.start, undone.end], [edited.start, edited.end], 'and the range goes back to what it was before the last edit: ' + JSON.stringify(undone));

  // And the row's other key: Ctrl + Shift + Z redoes it.
  await p.keyboard.press('Control+Shift+z');
  await p.waitForTimeout(500);
  const redone = await state();
  assert.deepEqual([redone.start, redone.end], [edited.start, edited.end], 'Ctrl + Shift + Z brings the edit back: ' + JSON.stringify(redone));
  assert.equal(redone.redo, false, 'with nothing left to redo: ' + JSON.stringify(redone));

  console.log('Round 9438: Ctrl + Z and Ctrl + Shift + Z undo and redo in the audio excerpt editor (' + JSON.stringify(edited) + ' -> ' + JSON.stringify(undone) + ' -> ' + JSON.stringify(redone) + ')');
  process.exit(0);
});
