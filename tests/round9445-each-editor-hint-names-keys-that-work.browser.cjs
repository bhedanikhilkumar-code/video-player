// Round 9445: a guard for the two editor hints - every key combination a hint prints does what the hint says.
//
// The hints are written by hand and nothing checked them against the handlers: round 9444 fixed one that printed a
// bare Shift+Z which does nothing. This reads each card's hint, takes every key combination out of the sentence, and
// presses it: an undo key has to offer a redo, and each redo key has to spend it. It is a guard - it passes on main.
const assert = require('node:assert/strict');
const path = require('node:path');

const COMBO = /(Ctrl\/Cmd\+Shift\+Z|Ctrl\/Cmd\+Z|Ctrl\/Cmd\+Q|Ctrl\+Shift\+Z|Ctrl\+Y)/g;

const press = (combo) => {
  if (/Q$/.test(combo)) return 'Control+q';
  if (/Shift/.test(combo)) return 'Control+Shift+z';
  if (/Y$/.test(combo)) return 'Control+y';
  return 'Control+z';
};
const isRedo = (combo) => /Shift/.test(combo) || /Y$/.test(combo) || /Q$/.test(combo);

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });

  const focus = (id) => p.evaluate((x) => {
    const input = document.querySelector('#' + x + ' input[type=text], #' + x + ' input:not([type])');
    if (input && input.blur) input.blur();
    const card = document.getElementById(x);
    if (card) { card.setAttribute('tabindex', '-1'); card.focus(); }
  }, id);

  // --- the frame editor: a captured frame and one mark give it history to step through.
  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9192-dark-frame.mp4'));
  await p.waitForTimeout(2500);
  await p.evaluate(() => { const b = document.getElementById('frameMarkup490'); if (b && b.tagName === 'DETAILS') b.open = true; });
  await p.waitForTimeout(300);
  await p.evaluate(() => document.getElementById('fmCapture490').click());
  await p.waitForTimeout(500);
  await p.evaluate(() => {
    const t = document.getElementById('fmText490');
    t.value = 'Round 9445';
    t.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('fmCentre490').click();
  });
  await p.waitForTimeout(400);

  const frameHint = await p.evaluate(() => {
    const card = document.getElementById('frameMarkup490');
    const ps = card ? Array.from(card.querySelectorAll('p.hint')) : [];
    return ps.map((x) => (x.textContent || '').replace(/\s+/g, ' ').trim()).filter((t) => /Ctrl\/Cmd\+Z/.test(t))[0] || '';
  });
  assert.ok(frameHint, 'the frame card prints a hint naming its keys');
  const frameCombos = Array.from(new Set(frameHint.match(COMBO) || []));
  assert.ok(frameCombos.length >= 3, 'the hint names its undo and both redo keys: ' + JSON.stringify(frameCombos));

  const frameState = () => p.evaluate(() => ({
    undo: !(document.getElementById('fmUndo490') || {}).disabled,
    redo: !(document.getElementById('fmRedo492') || {}).disabled
  }));

  for (const combo of frameCombos) {
    await focus('frameMarkup490');
    if (isRedo(combo)) {
      // Put something in the redo pile first: an undo always offers one.
      await p.keyboard.press('Control+z');
      await p.waitForTimeout(300);
      const before = await frameState();
      assert.equal(before.redo, true, 'frame: an undo offers a redo before ' + combo + ' is pressed');
      await focus('frameMarkup490');
      await p.keyboard.press(press(combo));
      await p.waitForTimeout(300);
      const after = await frameState();
      assert.equal(after.redo, false, 'frame: ' + combo + ' spends the redo, as the hint says (' + JSON.stringify(after) + ')');
    } else {
      const before = await frameState();
      assert.equal(before.undo, true, 'frame: there is an edit to undo before ' + combo + ' is pressed');
      await p.keyboard.press(press(combo));
      await p.waitForTimeout(300);
      const after = await frameState();
      assert.equal(after.redo, true, 'frame: ' + combo + ' undoes, as the hint says (' + JSON.stringify(after) + ')');
    }
  }

  // --- the audio excerpt editor: a range edit gives it history.
  await p.evaluate(() => {
    const box = document.getElementById('audioExcerpt549');
    if (box && box.tagName === 'DETAILS') box.open = true;
    const set = (id, v) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
    set('exStart549', '1');
    set('exEnd549', '2');
  });
  await p.waitForTimeout(400);

  const audioHint = await p.evaluate(() => {
    const el = document.getElementById('exUndoHint943');
    return el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '';
  });
  assert.ok(audioHint, 'the audio card prints a hint naming its keys');
  const audioCombos = Array.from(new Set(audioHint.match(COMBO) || []));
  assert.ok(audioCombos.length >= 3, 'the hint names its undo and both redo keys: ' + JSON.stringify(audioCombos));

  const audioState = () => p.evaluate(() => ({
    undo: !(document.getElementById('exUndo830') || {}).disabled,
    redo: !(document.getElementById('exRedo831') || {}).disabled
  }));

  for (const combo of audioCombos) {
    await focus('audioExcerpt549');
    if (isRedo(combo)) {
      await p.keyboard.press('Control+z');
      await p.waitForTimeout(300);
      const before = await audioState();
      assert.equal(before.redo, true, 'audio: an undo offers a redo before ' + combo + ' is pressed');
      await focus('audioExcerpt549');
      await p.keyboard.press(press(combo));
      await p.waitForTimeout(300);
      const after = await audioState();
      assert.equal(after.redo, false, 'audio: ' + combo + ' spends the redo, as the hint says (' + JSON.stringify(after) + ')');
    } else {
      const before = await audioState();
      assert.equal(before.undo, true, 'audio: there is an edit to undo before ' + combo + ' is pressed');
      await p.keyboard.press(press(combo));
      await p.waitForTimeout(300);
      const after = await audioState();
      assert.equal(after.redo, true, 'audio: ' + combo + ' undoes, as the hint says (' + JSON.stringify(after) + ')');
    }
  }

  console.log('Round 9445: every key both editor hints print does what the hint says (frame ' + JSON.stringify(frameCombos) + ', audio ' + JSON.stringify(audioCombos) + ')');
  process.exit(0);
});
