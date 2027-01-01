// GUARD-BUDGET: 100 s - measured 28 s alone on 2026-12-22, and it waits for the fixture, the bars to take their shape and one Raised to 100 s on 2026-12-27 (Round 14791, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// reload. Failing-first: with the chip's apply made a no-op the guard stops at "the chip is on and the bars look exactly as
// they did with it off".
// Round 13337 (w6): the Film bars chip, measured rather than assumed.
//
// The chip promises black bars sliding in at the top and bottom of the video. The bars are two divs that are always in the
// frame (.vp-filmbar.top and .vp-filmbar.bottom); what the chip changes is how they look, so the guard compares the style a
// person sees rather than a stored key or a class name.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, openSource }) => {
  await boot();
  await openSource();
  await p.waitForTimeout(500);
  const shape = () => p.evaluate(() => {
    const t = document.querySelector('.vp-filmbar.top'), b = document.querySelector('.vp-filmbar.bottom');
    const btn = document.getElementById('filmBarsBtn');
    const st = (el) => {
      if (!el) return null;
      const c = getComputedStyle(el);
      return [c.transform, c.height, c.opacity, c.visibility, c.backgroundImage].join('|');
    };
    return { top: st(t), bottom: st(b), pressed: btn ? btn.getAttribute('aria-pressed') : null, exists: !!(t && b) };
  });
  let s = await shape();
  assert.equal(s.exists, true, 'the film bars are not in the frame at all');
  assert.equal(s.pressed, 'false', 'the Film bars chip does not start off');
  const off = s.top + '#' + s.bottom;

  await p.click('#filmBarsBtn');
  await p.waitForTimeout(700);
  s = await shape();
  assert.equal(s.pressed, 'true', 'the chip did not turn on');
  assert.notEqual(s.top + '#' + s.bottom, off, 'the chip is on and the bars look exactly as they did with it off');

  await p.click('#filmBarsBtn');
  await p.waitForTimeout(700);
  s = await shape();
  assert.equal(s.pressed, 'false', 'the chip did not turn off');
  assert.equal(s.top + '#' + s.bottom, off, 'the chip is off and the bars did not go back to how they were');

  await p.click('#filmBarsBtn');
  await p.waitForTimeout(300);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1200);
  s = await shape();
  assert.equal(s.pressed, 'true', 'the chip did not survive the reload');
  assert.notEqual(s.top + '#' + s.bottom, off, 'after the reload the bars are back to their off shape with the chip on');

  console.log('film bars slide in at the top and bottom and the choice survives a reload');
});
