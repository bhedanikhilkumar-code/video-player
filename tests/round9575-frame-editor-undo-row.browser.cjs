// Round 9575 (w2): the frame editor's half of the Ctrl+Z row, measured.
//
// The lane notes listed the whole row (Ctrl+Z / Ctrl+Shift+Z in the frame editor and the audio excerpt editor) as
// unmeasurable. Its reason was right about the shape - it needs an open editor with an edit applied - and the frame
// editor half turns out to be reachable with a file and one mark.
//
// Measured here: capture a frame, add one mark through the card's own coordinate path, then Ctrl+Z takes the count back
// to zero and Ctrl+Shift+Z puts it back. The audio excerpt half is NOT measured: its Undo button stayed disabled in
// every state this fixture could build (a typed start value, the whole-file preset, the half preset), so its history
// records through an interaction I have not found yet. That is a gap in this test, not a claim about the card.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9572-25fps.mp4'));
  await p.waitForTimeout(1500);

  await p.evaluate(() => {
    const b = document.getElementById('fmCapture490');
    const card = b.closest('details');
    if (card) card.open = true;
    b.click();
  });
  await p.waitForTimeout(1200);

  const state = () => p.evaluate(() => {
    const card = document.getElementById('fmCapture490').closest('details');
    const count = [...card.querySelectorAll('p')].map((x) => x.textContent.trim()).find((t) => /^Marks: \d+ of 60/.test(t)) || '';
    return {
      marks: Number((count.match(/Marks: (\d+)/) || [])[1]),
      undo: document.getElementById('fmUndo490').disabled,
      redo: document.getElementById('fmRedo492').disabled,
    };
  });
  const press = (shift) => p.evaluate((s) => {
    const card = document.getElementById('fmCapture490').closest('details');
    card.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, shiftKey: s, bubbles: true, cancelable: true }));
  }, shift);

  const captured = await state();
  assert.equal(captured.marks, 0, 'a fresh capture has no marks');
  assert.equal(captured.undo, true, 'and nothing to undo yet');

  // One mark through the card's own coordinate path.
  await p.evaluate(() => document.getElementById('fmPreciseAdd494').click());
  await p.waitForTimeout(500);
  const marked = await state();
  assert.equal(marked.marks, 1, 'one mark is one mark');
  assert.equal(marked.undo, false, 'and there is something to undo now');

  // Ctrl+Z takes it back.
  await press(false);
  await p.waitForTimeout(500);
  const undone = await state();
  assert.equal(undone.marks, 0, 'Ctrl+Z removes the mark');
  assert.equal(undone.undo, true, 'and leaves nothing to undo');
  assert.equal(undone.redo, false, 'and something to redo');

  // Ctrl+Shift+Z puts it back.
  await press(true);
  await p.waitForTimeout(500);
  const redone = await state();
  assert.equal(redone.marks, 1, 'Ctrl+Shift+Z puts the mark back');
  assert.equal(redone.redo, true, 'and leaves nothing to redo');

  assert.deepEqual(errors, []);
  console.log('PASS the frame editor undoes and redoes its marks with Ctrl+Z and Ctrl+Shift+Z');
}).catch((e) => { console.error(e); process.exitCode = 1; });
