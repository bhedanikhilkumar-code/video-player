// NOTE (round 8442): this guards the root clip, not overflow. With html{overflow-x:clip} the page cannot pan, whatever the
// content does, so a passing pan check says nothing about content being cut off; measure body.scrollWidth or element edges for that.
// Round 8419 (worker 4): the page does not pan sideways after the viewport changes, only after it loads.
//
// body{overflow-x:clip} is propagated to the viewport when the page lays out, and after a resize the propagation is not
// re-established: measured on the previous tree, a page loaded wide and resized to 390 pans 177px sideways, and 247px at
// 320, while the same page loaded at that width does not move at all. A rotation is a resize, so on a phone this is the
// page sliding under the thumb. The root now clips sideways overflow as well, which the viewport honours whatever the
// width, and the strip keeps scrolling inside itself, which is what a scroller is for.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p }) => {
  const pan = () => p.evaluate(() => {
    window.scrollTo(9999, 0);
    const x = window.scrollX;
    window.scrollTo(0, 0);
    return x;
  });

  // the harness opens at a desktop width: this is the "loaded wide, then turned" case, not a fresh narrow load
  for (const w of [390, 320, 390]) {
    await p.setViewportSize({ width: w, height: 844 });
    await p.waitForTimeout(700);
    const moved = await pan();
    assert.equal(moved, 0, 'the page must not pan sideways after resizing to ' + w + 'px, it moved ' + moved + 'px');
  }

  // the strip still scrolls inside itself, all the way to its end, with a sideways scroll gesture over it
  const strip = await p.evaluate(() => {
    const fn = document.getElementById('featNav');
    return fn ? { missing: false, canScroll: fn.scrollWidth > fn.clientWidth } : { missing: true };
  });
  assert.equal(strip.missing, false, 'the feature strip is on the page');
  assert.ok(strip.canScroll, 'the strip still has more to show than fits');
  const box = await p.locator('#featNav').boundingBox();
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  for (let i = 0; i < 6; i++) { await p.mouse.wheel(600, 0); await p.waitForTimeout(90); }
  const scrolled = await p.evaluate(() => {
    const fn = document.getElementById('featNav');
    return { left: Math.round(fn.scrollLeft), max: fn.scrollWidth - fn.clientWidth };
  });
  assert.ok(scrolled.left > 0, 'the strip scrolls when a sideways gesture lands on it, scrollLeft ' + scrolled.left);
  assert.ok(scrolled.left + 4 >= scrolled.max, 'the strip still reaches its end: ' + scrolled.left + ' of ' + scrolled.max);

  // the sticky nav, checked after a resize rather than after a fresh load
  await p.setViewportSize({ width: 320, height: 844 });
  await p.waitForTimeout(600);
  const sticky = await p.evaluate(async () => {
    const nav = document.querySelector('.feat-nav');
    if (!nav) return { missing: true };
    window.scrollTo(0, 600);
    await new Promise((r) => setTimeout(r, 140));
    const top = Math.round(nav.getBoundingClientRect().top);
    window.scrollTo(0, 0);
    await new Promise((r) => setTimeout(r, 80));
    return { top, pos: getComputedStyle(nav).position };
  });
  assert.equal(sticky.missing, undefined, 'the nav is on the page');
  assert.equal(sticky.pos, 'sticky', 'the nav is still the sticky bar');
  assert.ok(sticky.top >= 0 && sticky.top <= 20, 'the nav stays pinned near the top after a resize and a scroll, got ' + sticky.top + 'px');

  // the round trip the phone case is: 390 -> 320 -> 390, no pan at any stop
  for (const w of [390, 320, 390]) {
    await p.setViewportSize({ width: w, height: 844 });
    await p.waitForTimeout(500);
    const moved = await pan();
    assert.equal(moved, 0, 'the page must not pan on the round trip at ' + w + 'px, it moved ' + moved + 'px');
  }

  console.log('  no pan at 390/320/390 including the round trip; strip reached ' + scrolled.left + ' of ' + scrolled.max + ' by gesture; sticky nav top ' + sticky.top + 'px after a resize');
  console.log('PASS: the page does not pan sideways after a resize or on a 390 -> 320 -> 390 round trip, the feature strip still scrolls to its end by gesture, and the nav still sticks after a resize');
});
