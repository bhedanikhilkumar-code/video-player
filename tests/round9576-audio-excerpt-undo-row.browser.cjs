// Round 9576 (w2): the audio excerpt editor's half of the Ctrl+Z row, measured - the half round 9575 could not reach.
//
// Round 9575's attempt failed on the fixture, not the card: it set the start value and dispatched only a "change" event,
// and this card listens on "input", so its history never recorded and its Undo stayed disabled. Typing fires "input";
// setting .value from a script does not. With "input" dispatched the history records and the keys work.
//
// Measured: start 0 to 0.5 enables Undo; Ctrl+Z takes the start back to 0 and leaves Redo enabled; Ctrl+Shift+Z puts
// 0.5 back.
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

  const state = () => p.evaluate(() => ({
    start: document.getElementById('exStart549').value,
    undo: document.getElementById('exUndo830').disabled,
    redo: document.getElementById('exRedo831').disabled,
  }));
  const press = (shift) => p.evaluate((s) => {
    const card = document.getElementById('exStart549').closest('details');
    card.open = true;
    card.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, shiftKey: s, bubbles: true, cancelable: true }));
  }, shift);

  const fresh = await state();
  assert.equal(fresh.start, '0', 'the range starts at 0');
  assert.equal(fresh.undo, true, 'and there is nothing to undo yet');

  // Typing a new start is an "input" event, which is what this card records.
  await p.evaluate(() => {
    const s = document.getElementById('exStart549');
    s.value = '0.5';
    s.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.waitForTimeout(500);
  const changed = await state();
  assert.equal(changed.start, '0.5', 'the start is 0.5');
  assert.equal(changed.undo, false, 'and there is something to undo now');

  await press(false);
  await p.waitForTimeout(500);
  const undone = await state();
  assert.equal(undone.start, '0', 'Ctrl+Z takes the start back to 0');
  assert.equal(undone.undo, true, 'and leaves nothing to undo');
  assert.equal(undone.redo, false, 'and something to redo');

  await press(true);
  await p.waitForTimeout(500);
  const redone = await state();
  assert.equal(redone.start, '0.5', 'Ctrl+Shift+Z puts 0.5 back');
  assert.equal(redone.redo, true, 'and leaves nothing to redo');

  assert.deepEqual(errors, []);
  console.log('PASS the audio excerpt editor undoes and redoes its range with Ctrl+Z and Ctrl+Shift+Z');
}).catch((e) => { console.error(e); process.exitCode = 1; });
