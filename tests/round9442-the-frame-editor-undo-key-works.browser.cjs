// Round 9442: the other half of round 9437's row - Ctrl + Z really undoes an edit in the frame editor.
//
// 9437 added a list row saying Ctrl + Z / Ctrl + Shift + Z undo and redo in the frame editor and the audio excerpt
// editor. 9438 drove the audio half. This drives the frame editor with a real video file: capture a frame, add a
// mark, then press the row's own keys and watch the editor's Undo and Redo buttons agree with them.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });

  // A device video with a picture: the editor refuses an audio-only file.
  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9192-dark-frame.mp4'));
  await p.waitForTimeout(2500);
  await p.evaluate(() => {
    const box = document.getElementById('frameMarkup490');
    if (box && box.tagName === 'DETAILS') box.open = true;
  });
  await p.waitForTimeout(400);

  const state = () => p.evaluate(() => ({
    canvas: (document.getElementById('fmCanvas490') || {}).width,
    undo: !(document.getElementById('fmUndo490') || {}).disabled,
    redo: !(document.getElementById('fmRedo492') || {}).disabled
  }));

  await p.evaluate(() => document.getElementById('fmCapture490').click());
  await p.waitForTimeout(600);
  const captured = await state();
  assert.ok(captured.canvas > 1, 'the frame is captured onto the canvas: ' + JSON.stringify(captured));
  assert.equal(captured.undo, false, 'a fresh frame has nothing to undo: ' + JSON.stringify(captured));

  // One mark, the way the card asks for it: label text first, then Add centred text.
  await p.evaluate(() => {
    const t = document.getElementById('fmText490');
    t.value = 'Round 9442';
    t.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('fmCentre490').click();
  });
  await p.waitForTimeout(500);
  const marked = await state();
  assert.equal(marked.undo, true, 'the mark gives the editor something to undo: ' + JSON.stringify(marked));
  assert.equal(marked.redo, false, 'and nothing to redo: ' + JSON.stringify(marked));

  // The row's keys, with the focus on the card rather than in the text field (the editor leaves the keys to a field).
  const focusCard = () => p.evaluate(() => {
    const t = document.getElementById('fmText490');
    if (t && t.blur) t.blur();
    const card = document.getElementById('frameMarkup490');
    if (card) { card.setAttribute('tabindex', '-1'); card.focus(); }
  });
  await focusCard();
  await p.keyboard.press('Control+z');
  await p.waitForTimeout(500);
  const undone = await state();
  assert.equal(undone.redo, true, 'Ctrl + Z undoes the mark, so redo becomes possible: ' + JSON.stringify(undone));

  await p.keyboard.press('Control+Shift+z');
  await p.waitForTimeout(500);
  const redone = await state();
  assert.equal(redone.redo, false, 'Ctrl + Shift + Z puts the mark back: ' + JSON.stringify(redone));

  console.log('Round 9442: Ctrl + Z and Ctrl + Shift + Z undo and redo in the frame editor (' + JSON.stringify(captured) + ' -> ' + JSON.stringify(marked) + ' -> ' + JSON.stringify(undone) + ' -> ' + JSON.stringify(redone) + ')');
  process.exit(0);
});
