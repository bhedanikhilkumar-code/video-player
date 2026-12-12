const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
// Round 3497: the shortcut sheet lists every shortcut inside a card that scrolls. Its Close button was the
// last thing in that scroll - about 2,600px below the fold on a phone, with no backdrop tap to fall
// back on - so the only quick way out was a hardware Escape key. The button is pinned to the bottom
// edge of the card now, and the list scrolls under it.

const open = async (w, h) => {
  await p.setViewportSize({ width: w, height: h });
  await p.waitForTimeout(400);
  await p.keyboard.press('?');
  await p.waitForTimeout(600);
};
const state = () => p.evaluate(() => {
  const ov = document.getElementById('scHelpOverlay');
  if (!ov || ov.hidden) return { open: false };
  const card = ov.querySelector('.sc-help-card');
  const close = document.getElementById('scHelpClose');
  const cb = card.getBoundingClientRect(), xb = close.getBoundingClientRect();
  const cx = Math.round(xb.left + xb.width / 2), cy = Math.round(xb.top + xb.height / 2);
  const hit = document.elementFromPoint(cx, cy);
  return {
    open: true,
    card: { top: Math.round(cb.top), bottom: Math.round(cb.bottom), scrollH: card.scrollHeight, clientH: card.clientHeight, scrollTop: Math.round(card.scrollTop) },
    close: { top: Math.round(xb.top), bottom: Math.round(xb.bottom), h: Math.round(xb.height), w: Math.round(xb.width) },
    onScreen: xb.top >= cb.top - 1 && xb.bottom <= cb.bottom + 1 && xb.bottom <= innerHeight && xb.top >= 0,
    hitIsClose: !!(hit && (hit === close || close.contains(hit))),
    scrollable: card.scrollHeight - card.clientHeight > 200,
  };
});

for (const [w, h] of [[390, 844], [320, 568]]) {
  await open(w, h);
  const s = await state();
  const where = w + 'x' + h;
  assert.ok(s.open, 'the shortcut sheet did not open at ' + where);
  assert.ok(s.scrollable, 'the sheet no longer scrolls at ' + where + ', so this check proves nothing');
  assert.equal(s.card.scrollTop, 0, 'the sheet is not at the top when it opens at ' + where);
  assert.ok(s.onScreen, 'the Close button is outside the card\'s visible box at ' + where
    + ' (button ' + s.close.top + '-' + s.close.bottom + ', card ' + s.card.top + '-' + s.card.bottom + ')');
  assert.ok(s.hitIsClose, 'the Close button is painted but the point at its centre is not the button at ' + where);
  // It has to be a real tap target, not a sliver.
  assert.ok(s.close.h >= 40 && s.close.w >= 60, 'the Close button is ' + s.close.w + 'x' + s.close.h + ' at ' + where);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(300);
  assert.equal((await state()).open, false, 'Escape no longer closes the sheet at ' + where);
}

// A tap on the button closes the sheet, from the top of the list.
await open(390, 844);
const s = await state();
const cx = await p.evaluate(() => { const b = document.getElementById('scHelpClose').getBoundingClientRect(); return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) }; });
assert.ok(s.onScreen, 'the Close button is not on screen before the tap');
await p.mouse.click(cx.x, cx.y);
await p.waitForTimeout(350);
assert.equal((await state()).open, false, 'tapping the Close button did not close the sheet');

assert.deepEqual(errors, []);
console.log('PASS: the shortcut sheet\'s Close button is pinned inside the card at 390x844 and 320x568, is a real tap target where it is painted, and closes the sheet by tap as well as by Escape.');
});
