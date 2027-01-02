const fx=require('./vp-fixtures.cjs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
// Round 3508: the stage's accessible name said only "Car mode", so a screen reader user opening it was told
// the stage had arrived but not what was on it - the video's name sat inside as text to be found by reading
// on. It is the stage's description now, so opening it announces "Car mode, dialog, <title>".

await p.setViewportSize({ width: 844, height: 390 });
await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
await p.waitForTimeout(1800);

await p.evaluate(() => {
  const b = document.getElementById('carBtn287');
  b.scrollIntoView({ block: 'center', behavior: 'instant' });
  b.focus();
  b.click();
});
await p.waitForTimeout(700);

const m = await p.evaluate(() => {
  const ov = document.getElementById('vpCar287');
  if (!ov) return { open: false };
  const ids = (ov.getAttribute('aria-describedby') || '').trim().split(/\s+/).filter(Boolean);
  const desc = ids.map(id => document.getElementById(id));
  return {
    open: true,
    name: ov.getAttribute('aria-label') || '',
    describedby: ids.join(' '),
    resolved: desc.length,
    insideDialog: desc.every(el => el && ov.contains(el)),
    text: desc.map(el => (el ? (el.textContent || '').trim() : '')).join(' '),
    titleText: (ov.querySelector('.car-title').textContent || '').trim(),
  };
});

assert.ok(m.open, 'car mode did not open');
assert.ok(m.name.length > 2, 'the stage has no accessible name');
assert.ok(m.describedby.length > 0, 'the stage has no description, so the announcement is just its name: "' + m.name + '"');
assert.equal(m.resolved, m.describedby.split(/\s+/).length, 'the description points at an element that is not on the page');
assert.ok(m.insideDialog, 'the description element is outside the stage');
assert.ok(m.text.length > 2, 'the description is empty');
assert.equal(m.text, m.titleText, 'the description is not the title shown in the stage ("' + m.text + '" vs "' + m.titleText + '")');
assert.ok(/sample/i.test(m.text), 'the description is not the name of the video that is loaded: ' + m.text);

assert.deepEqual(errors, []);
console.log('PASS: opening the stage announces its name and the video it is showing - "' + m.name + ', ' + m.text + '".');
});
