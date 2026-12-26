const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
// Round 3505: round 3494 put the key in the Undo chip's label. The chip is a flex item that may shrink,
// so at 320px "Undo (Alt+Z)" broke over two lines inside a 72px box, and the Hindi label did the same.
// The chip keeps one line now and the note's message gives up the width instead.

await p.setViewportSize({ width: 320, height: 568 });
await p.waitForTimeout(1700);

const raise = () => p.evaluate(() => {
  const old = document.querySelector('#vpToast .vp-undo');
  if (old) old.remove();
  window.vpToastUndo('Cleared the queue order for this device', function () {}, 'Queue restored');
  const t = document.getElementById('vpToast');
  const chip = t.querySelector('.vp-undo');
  const cb = chip.getBoundingClientRect(), tb = t.getBoundingClientRect();
  // how many line boxes the label's own text occupies - the chip's height also carries its padding
  const range = document.createRange();
  range.selectNodeContents(chip);
  return {
    label: (chip.textContent || '').trim(),
    lineRects: range.getClientRects().length,
    w: Math.round(cb.width), h: Math.round(cb.height),
    clipped: chip.scrollWidth - chip.clientWidth,
    insideNote: cb.left >= tb.left - 1 && cb.right <= tb.right + 1,
    noteRight: Math.round(tb.right), vw: innerWidth,
    noteOverflow: t.scrollWidth - t.clientWidth,
  };
});

for (const mode of ['', 'big-text']) {
  await p.evaluate(m => { document.documentElement.classList.remove('big-text'); if (m) document.documentElement.classList.add(m); }, mode);
  await p.waitForTimeout(250);
  const m = await raise();
  const where = mode || 'normal text';
  assert.ok(/Alt\+Z/.test(m.label), 'the chip does not name the key at ' + where + ': ' + m.label);
  assert.ok(m.lineRects <= 1, 'the Undo chip wraps over ' + m.lineRects + ' lines at ' + where + ' (' + m.w + 'x' + m.h + 'px)');
  assert.equal(m.clipped, 0, 'the chip clips its own label at ' + where);
  assert.ok(m.insideNote, 'the chip sits outside the note at ' + where);
  assert.ok(m.noteRight <= m.vw, 'the note runs past the right edge at ' + where);
  assert.ok(m.noteOverflow <= 1, 'the note scrolls sideways at ' + where + ' (' + m.noteOverflow + 'px)');
}

// The Hindi label is the long one, so it gets the same check.
await p.evaluate(() => { document.documentElement.classList.remove('big-text'); if (window.__vpSetLangOnce) window.__vpSetLangOnce('hi'); });
await p.waitForTimeout(1800);
const hi = await raise();
assert.ok(/Alt\+Z/.test(hi.label), 'the Hindi chip does not name the key: ' + hi.label);
assert.ok(hi.lineRects <= 1, 'the Hindi Undo chip wraps over ' + hi.lineRects + ' lines (' + hi.w + 'x' + hi.h + 'px)');
assert.equal(hi.clipped, 0, 'the Hindi chip clips its own label');
assert.ok(hi.insideNote, 'the Hindi chip sits outside the note');
assert.ok(hi.noteRight <= hi.vw, 'the Hindi note runs past the right edge');

assert.deepEqual(errors, []);
console.log('PASS: the Undo chip keeps its key on one line at 320px in English and Hindi, in normal text and in Larger text, and the note stays inside the screen.');
});
