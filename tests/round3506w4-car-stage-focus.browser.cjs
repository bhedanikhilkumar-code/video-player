const fx=require('./vp-fixtures.cjs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
// Round 3506: car mode takes the whole screen as a modal dialog, and Tab past its last control put the
// focus on the page body - outside the dialog - so a keyboard user lost the stage on the way round. The
// stage keeps Tab inside itself now, and Escape still gives the page back to whatever had it before.

await p.setViewportSize({ width: 844, height: 390 });
await p.setInputFiles('#lpFile', [fx.clip('sample.mp4', 5), fx.clip('second-file.mp4', 5)]);
await p.waitForTimeout(1800);

// Open it from a control that had the focus, the way a keyboard user would.
await p.evaluate(() => {
  const b = document.getElementById('carBtn287');
  b.scrollIntoView({ block: 'center', behavior: 'instant' });
  b.focus();
  b.click();
});
await p.waitForTimeout(600);

const state = () => p.evaluate(() => {
  const ov = document.getElementById('vpCar287');
  const a = document.activeElement;
  return {
    open: !!ov,
    inside: ov ? ov.contains(a) : null,
    el: a ? (a.className || a.tagName || a.id) : 'none',
    isBody: a === document.body,
  };
});

const first = await state();
assert.ok(first.open, 'car mode did not open');
assert.ok(first.inside, 'focus did not land inside the stage (' + first.el + ')');

// 1. Every control on the strip that can take the focus is reachable, and focus never leaves the stage.
// Previous and next are disabled at the ends of the queue, and a disabled control is not a tab stop.
const enabled = await p.evaluate(() => {
  const ov = document.getElementById('vpCar287');
  return [...ov.querySelectorAll('button, input')]
    .filter(el => !el.disabled && (el.offsetWidth > 0 || el.offsetHeight > 0))
    .map(el => el.className);
});
assert.ok(enabled.length >= 4, 'the stage has fewer controls than expected: ' + enabled.join(', '));
const seen = new Set();
for (let i = 0; i < enabled.length * 2; i++) {
  await p.keyboard.press('Tab');
  await p.waitForTimeout(70);
  const s = await state();
  assert.ok(s.inside, 'Tab ' + (i + 1) + ' took the focus out of the stage to ' + s.el);
  assert.ok(!s.isBody, 'Tab ' + (i + 1) + ' left the focus on the page body');
  seen.add(s.el);
}
for (const want of enabled) {
  assert.ok([...seen].includes(want), 'the keyboard cannot reach ' + want + ' (saw ' + [...seen].join(', ') + ')');
}

// 2. Backwards wraps the other way, from the first control to the last.
const order = await p.evaluate(() => {
  const ov = document.getElementById('vpCar287');
  const f = [...ov.querySelectorAll('button, input')].filter(el => !el.disabled && (el.offsetWidth > 0 || el.offsetHeight > 0));
  f[0].focus();
  return { first: f[0].className, last: f[f.length - 1].className };
});
await p.waitForTimeout(100);
await p.keyboard.press('Shift+Tab');
await p.waitForTimeout(150);
const back = await state();
assert.ok(back.inside, 'Shift+Tab from the first control left the stage (' + back.el + ')');
assert.equal(back.el, order.last, 'Shift+Tab from ' + order.first + ' went to ' + back.el + ' instead of the last control ' + order.last);

// 3. Escape gives the page back, to the control that opened the stage.
await p.keyboard.press('Escape');
await p.waitForTimeout(400);
const closed = await p.evaluate(() => ({ open: !!document.getElementById('vpCar287'), active: document.activeElement ? (document.activeElement.id || document.activeElement.className) : null }));
assert.equal(closed.open, false, 'Escape did not close the stage');
assert.equal(closed.active, 'carBtn287', 'the focus did not come back to the control that opened the stage (' + closed.active + ')');

assert.deepEqual(errors, []);
console.log('PASS: car mode keeps the keyboard inside itself - every control on the strip is reachable, Tab and Shift+Tab wrap inside the stage instead of falling to the page body, and Escape returns the focus to the control that opened it.');
});
