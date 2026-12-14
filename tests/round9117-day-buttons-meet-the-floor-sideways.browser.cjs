// Round 9117: the activity calendar's day buttons take their 44px floor from `@media (max-width:420px)`, so the
// same phone held sideways - 844 wide - falls back to the 34px base rule: 34x34 measured at 844x390 against 44x44
// at 390x844, the same control on the same phone. A finger does not need less room because the phone turned.
//
// The floor moves to `@media (pointer:coarse)`. The test asserts the query it relies on actually matches in each
// frame, so it cannot pass by luck on a frame where the rule is inert, and it measures only the pressable day
// buttons: the legend's mini cells are 14x14 with pointer-events none and are not targets.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, errors }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });

  const pass = async (w, h, label) => {
    await p.setViewportSize({ width: w, height: h });
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1000);
    await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(800);
    const m = await p.evaluate(() => {
      const card = document.getElementById('actCalCard');
      if (!card) return { missing: true };
      card.scrollIntoView({ block: 'center', behavior: 'instant' });
      const all = [].slice.call(card.querySelectorAll('.ac-d'));
      const pressable = all.filter((d) => getComputedStyle(d).pointerEvents !== 'none');
      const cb = card.getBoundingClientRect();
      const grid = card.querySelector('.ac-grid');
      const gb = grid ? grid.getBoundingClientRect() : null;
      return {
        vw: innerWidth, vh: innerHeight, docW: Math.round(document.scrollingElement.scrollWidth),
        coarse: matchMedia('(pointer:coarse)').matches,
        fine: matchMedia('(pointer:fine)').matches,
        total: all.length, pressable: pressable.length,
        card: { l: Math.round(cb.left), r: Math.round(cb.right) },
        grid: gb ? { l: Math.round(gb.left), r: Math.round(gb.right), w: Math.round(gb.width) } : null,
        days: pressable.map((d) => {
          // a day button that is off screen cannot own its own centre, so each is brought into view first; the
          // card and grid rects above were taken before this loop for that reason
          d.scrollIntoView({ block: 'center', behavior: 'instant' });
          const b = d.getBoundingClientRect();
          const hit = document.elementFromPoint(Math.round(b.left + b.width / 2), Math.round(b.top + b.height / 2));
          return { w: Math.round(b.width), h: Math.round(b.height), own: hit ? (hit === d || d.contains(hit)) : false, label: (d.getAttribute('aria-label') || d.textContent || '').trim().slice(0, 14) };
        })
      };
    });
    assert.ok(!m.missing, label + ': the activity calendar is there');
    assert.equal(m.coarse, true, label + ': the frame reports a coarse pointer, which is what the fix keys on (' + m.coarse + ')');
    assert.equal(m.fine, false, label + ': and not a fine one (' + m.fine + ')');
    assert.ok(m.pressable >= 28, label + ': the calendar has its day buttons (' + m.pressable + ' of ' + m.total + ')');
    for (const d of m.days) {
      // the height is the floor this round moves to the pointer. The width is the grid's own arithmetic - seven
      // columns inside a 390-wide card - and forcing 44 wide would push the grid out of the card, which is the
      // trade main ruled out; so the width is held to what the card can give and reported rather than asserted at 44.
      assert.ok(d.h >= 44, label + ': the "' + d.label + '" day button is at least 44 tall (' + d.w + 'x' + d.h + ')');
      assert.ok(d.w >= 38, label + ': and keeps the width the grid gives it (' + d.w + 'x' + d.h + ')');
      assert.ok(d.own, label + ': the middle of the "' + d.label + '" day button lands on it');
    }
    assert.ok(m.grid && m.grid.l >= m.card.l - 0.5 && m.grid.r <= m.card.r + 0.5, label + ': the grid stays inside the card (' + JSON.stringify(m.grid) + ' in ' + JSON.stringify(m.card) + ')');
    const panned = await p.evaluate(() => { window.scrollTo(9999, 0); const x = window.scrollX; window.scrollTo(0, 0); return x; });
    assert.equal(panned, 0, label + ': the page does not pan sideways after the growth (moved ' + panned + 'px; the document measures ' + m.docW + ' of ' + m.vw + ' because the feature strip is a scroller)');
    return m;
  };

  const a = await pass(844, 390, '844x390');
  const b = await pass(390, 844, '390x844');
  console.log('round 9117: 844x390 ' + a.pressable + ' day buttons, sizes ' + JSON.stringify([...new Set(a.days.map((d) => d.w + 'x' + d.h))]) + ', grid ' + a.grid.w + ' in card ' + (a.card.r - a.card.l) + ', coarse ' + a.coarse);
  console.log('  390x844 ' + b.pressable + ' day buttons, sizes ' + JSON.stringify([...new Set(b.days.map((d) => d.w + 'x' + d.h))]) + ', grid ' + b.grid.w + ' in card ' + (b.card.r - b.card.l) + ', coarse ' + b.coarse);
  assert.deepEqual(errors, [], 'no page errors: ' + errors.join(' | '));
  console.log('PASS: the day buttons hold the 44px floor in both frames, the page does not pan sideways after the growth, and no page errors');
});
