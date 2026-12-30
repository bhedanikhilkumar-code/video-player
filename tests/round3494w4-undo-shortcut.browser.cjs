const fx=require('./vp-fixtures.cjs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
// Round 3494: the note is the last element in the body, so its Undo sat at focus stop 2820 of 2821 -
// a keyboard user could only reach it by wrapping round from the top of the page. Alt+Z undoes the
// action the live note is offering, from wherever the focus is. The chip names the key.

await p.setViewportSize({ width: 390, height: 844 });
await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
await p.waitForTimeout(1600);

const shown = () => p.evaluate(() => {
  const t = document.getElementById('vpToast');
  return !!t && t.classList.contains('show');
});

// 1. A real undoable note, raised the way the app raises one, with the focus parked mid-page.
const chip = await p.evaluate(() => {
  window.__undo3494 = false;
  const deep = document.getElementById('dlQAllBtn');
  deep.scrollIntoView({ block: 'center', behavior: 'instant' });
  deep.focus();
  window.vpToastUndo('Cleared the queue', function () { window.__undo3494 = true; }, 'Queue restored');
  const b = document.querySelector('#vpToast .vp-undo');
  return { label: b ? b.textContent : null, focused: document.activeElement ? document.activeElement.id : null };
});
assert.equal(chip.focused, 'dlQAllBtn', 'the focus is parked on a control in the middle of the page');
assert.ok(chip.label && /Alt\+Z/.test(chip.label), 'the Undo chip does not name the key that reaches it: ' + chip.label);
assert.ok(await shown(), 'the note did not appear');

// 2. The shortcut reaches it from there.
await p.keyboard.press('Alt+z');
await p.waitForTimeout(250);
assert.equal(await p.evaluate(() => window.__undo3494), true, 'Alt+Z did not undo the action the live note offered');
// the app answers an undo with its own "Queue restored" note, so the note being up again is right;
// what must be gone is the Undo it offered
assert.equal(await p.evaluate(() => !!document.querySelector('#vpToast .vp-undo')), false, 'the note still offers the Undo that was just taken');

// 3. Nothing happens with no undoable note up.
await p.waitForTimeout(300);
await p.evaluate(() => { window.__undo3494 = false; });
await p.keyboard.press('Alt+z');
await p.waitForTimeout(200);
assert.equal(await p.evaluate(() => window.__undo3494), false, 'Alt+Z undid something with no undoable note on screen');

// 4. Nothing happens while a field has focus: on some layouts Alt+Z types a character.
const field = await p.evaluate(() => {
  window.__undo3494 = false;
  window.vpToastUndo('Cleared the queue again', function () { window.__undo3494 = true; }, 'Queue restored');
  const el = [...document.querySelectorAll('input[type=text],input[type=url],input:not([type])')]
    .filter(e => { const b = e.getBoundingClientRect(); return b.width > 4 && b.height > 4 && getComputedStyle(e).visibility !== 'hidden'; })[0];
  if (!el) return null;
  el.scrollIntoView({ block: 'center', behavior: 'instant' });
  el.focus();
  return { id: el.id || el.tagName };
});
assert.ok(field, 'no text field on the page to check the guard against');
await p.keyboard.press('Alt+z');
await p.waitForTimeout(250);
assert.equal(await p.evaluate(() => window.__undo3494), false, 'Alt+Z fired while the focus was in a text field (' + field.id + ')');
assert.ok(await shown(), 'the note went away even though the shortcut should not have fired in a field');

// 5. The chip's new words are translated, not English in a Hindi app.
await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) t.classList.remove('show'); });
await p.evaluate(() => window.__vpSetLangOnce('hi'));
await p.waitForTimeout(1800);
const hi = await p.evaluate(() => {
  window.vpToastUndo('Cleared the queue', function () {}, 'Queue restored');
  const b = document.querySelector('#vpToast .vp-undo');
  return b ? b.textContent : null;
});
assert.ok(hi && /Alt\+Z/.test(hi), 'the Undo chip does not name the key in Hindi: ' + hi);
assert.ok(hi && !/^Undo/.test(hi), 'the Undo chip is still English in a Hindi app: ' + hi);

assert.deepEqual(errors, []);
console.log('PASS: Alt+Z undoes what the live note offers from a mid-page focus where Tab could never reach the note, the chip names the key, and it does nothing with no undoable note up or while a field has focus.');
});
