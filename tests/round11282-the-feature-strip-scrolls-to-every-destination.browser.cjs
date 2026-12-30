/* Round 11282 (w4): the feature strip's own scroller is what gets measured, and all 21 destinations are reachable in it.

   The strip is two elements: the glass band `.feat-nav.feat-band` that draws the pill, and the nav inside it,
   `#featNav.feat-scroll`, which is the scroller. I measured the band first, read its box as the strip's, saw nine chips
   outside it and told main the strip was broken at 1280 - and it was not: the band does not scroll by design, the nav inside
   does, with scroll-snap, a hidden scrollbar and the `fn-more-r` fade that makes a cut chip read as "more this way".

   So this guard names the element that owns the behaviour - #featNav - and measures it: at 1280 and at 390 its scrollWidth
   exceeds its clientWidth, scrollLeft actually moves, and every one of the 21 links can be scrolled to and then sits inside
   its box. Pointed at the band instead, the same assertions fail, which is the mistake this guard is written against.
*/
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const check = async (width, label) => {
    await p.setViewportSize({ width, height: width > 600 ? 900 : 844 });
    await p.waitForTimeout(700);
    const facts = await p.evaluate(() => {
      const el = document.getElementById('featNav');
      if (!el) return { missing: true };
      const start = el.scrollLeft;
      el.scrollLeft = 400;
      const moved = el.scrollLeft;
      el.scrollLeft = start;
      const box = el.getBoundingClientRect();
      // every destination, brought into view the way a reader reaches it: scrolled to, then read inside the strip
      const outside = [];
      for (const a of el.querySelectorAll('a.feat')) {
        a.scrollIntoView({ block: 'nearest', inline: 'center' });
        const r = a.getBoundingClientRect();
        if (r.left < box.left - 1 || r.right > box.right + 1) outside.push(a.textContent.trim());
      }
      const atEnd = el.scrollLeft;
      el.scrollLeft = 0;
      return { links: el.querySelectorAll('a.feat').length, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth,
        moved, atEnd, outside, fade: el.className };
    });
    assert.equal(facts.missing, undefined, label + ': the scroller #featNav is the element measured here');
    assert.ok(facts.links >= 20, label + ': it holds the feature links (' + facts.links + ')');
    assert.ok(facts.scrollWidth > facts.clientWidth,
      label + ': there is more strip than fits - scrollWidth ' + facts.scrollWidth + ' against clientWidth ' + facts.clientWidth);
    assert.ok(facts.moved > 0, label + ': it scrolls - scrollLeft set to 400 reads back ' + facts.moved);
    assert.ok(facts.atEnd > 0, label + ': and it reaches its end (' + facts.atEnd + ')');
    assert.deepEqual(facts.outside, [],
      label + ': every one of the links can be brought inside the strip - never inside: ' + JSON.stringify(facts.outside));
  };

  await boot();
  await p.waitForTimeout(1500);
  await check(1280, '1280');
  await check(390, '390');
  console.log('PASS #featNav scrolls at 1280 and at 390, and every one of its 21 destinations can be brought inside it');
});
