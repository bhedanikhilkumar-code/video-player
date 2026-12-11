const fx=require('./vp-fixtures.cjs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
// Round 3492: a note closes on a plain timer. A note that carries Undo is the one case where the
// user has to reach it, and a keyboard user tabbing onto Undo (or onto the note's close button)
// had the note disappear under their focus and was dropped back to the page mid-action. The timer
// now stops while the pointer or the focus is on the note.

await p.setViewportSize({ width: 390, height: 844 });
await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
await p.waitForTimeout(1600);

const shown = () => p.evaluate(() => {
  const t = document.getElementById('vpToast');
  return !!t && t.classList.contains('show');
});

// 1. A short note, held by focus on its own close button.
await p.evaluate(() => window.toast('Held note', 1200));
await p.waitForTimeout(150);
assert.ok(await shown(), 'the note did not appear');
const hasClose = await p.evaluate(() => {
  const b = document.getElementById('vpToastClose');
  if (!b) return false;
  b.focus();
  return document.activeElement === b;
});
assert.ok(hasClose, 'the note has no focusable close button');
await p.waitForTimeout(2600);
assert.ok(await shown(), 'the note closed after 2.6s while the keyboard focus was still on its close button');

// 1b. The note's drain bar has to hold with it: a bar that runs to empty under a note that stays
// up says the opposite of what the note is doing.
const drain = () => p.evaluate(() => {
  const t = document.getElementById('vpToast');
  const a = (t.getAnimations({ subtree: true }) || []).filter(x => x.effect && x.effect.pseudoElement)[0];
  return a ? { t: Math.round(a.currentTime || 0), state: a.playState } : null;
});
const d1 = await drain();
assert.ok(d1, 'the note has no drain bar to check');
await p.waitForTimeout(500);
const d2 = await drain();
assert.ok(d2 && d2.state === 'paused', 'the drain bar keeps running under a note that is being held (' + d2.state + ')');
assert.ok(d2 && Math.abs(d2.t - d1.t) <= 60, 'the drain bar moved from ' + d1.t + 'ms to ' + d2.t + 'ms while the note was held');

// 2. Leaving the note lets it go.
await p.evaluate(() => document.activeElement.blur());
await p.waitForTimeout(2600);
assert.equal(await shown(), false, 'the note stayed up after focus left it');

// 3. The pointer holds it too, and leaving lets it go.
await p.evaluate(() => window.toast('Hovered note', 1200));
await p.waitForTimeout(150);
// the note itself ignores the pointer (pointer-events:none); its buttons are the part you can reach
const box = await p.evaluate(() => {
  const b = document.getElementById('vpToastClose').getBoundingClientRect();
  return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) };
});
await p.mouse.move(box.x, box.y);
await p.waitForTimeout(2600);
assert.ok(await shown(), 'the note closed after 2.6s while the pointer was resting on it');
await p.mouse.move(4, 4);
await p.waitForTimeout(2600);
assert.equal(await shown(), false, 'the note stayed up after the pointer left it');

assert.deepEqual(errors, []);
console.log('PASS: a note now waits while the keyboard focus or the pointer is on it, and closes once they leave, so Undo can be reached without the note vanishing underneath.');
});
