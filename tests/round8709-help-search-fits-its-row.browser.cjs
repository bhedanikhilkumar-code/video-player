// Round 8709: the Help search field had no width or height rule at all, so it kept the browser's default
// 215x40 box at every viewport. At 320 it sat in a 268px row, at 390 in a 324px row - both fine - but at 200%
// zoom on a 320-wide phone the row is 108px and the field ran 26..241, sticking 107px out of its own card.
// It was also 40px tall everywhere, under the 44px every other field in the app meets: the library search
// beside it measures 44 at all three sizes.
// This test checks the field against its own row, not against the document: at 160x284 the page scrolls
// sideways for a different reason (the Around card's bars reach 230px), which is not this field and not this
// lane.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c,errors}) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const rows = [];
  for (const [w, h] of [[160, 284], [320, 568], [390, 844]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.evaluate(() => { document.querySelectorAll('section.sec-collapsed .sec-toggle').forEach(b => b.click()); document.querySelectorAll('details:not([open]) > summary').forEach(s => s.click()); });
    await p.waitForTimeout(900);
    const m = await p.evaluate(() => {
      const el = document.getElementById('faqSearch'); if (!el) return { missing: true };
      el.scrollIntoView({ block: 'center' });
      const b = el.getBoundingClientRect(); const row = el.parentElement.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { vw: innerWidth, field: { w: el.offsetWidth, h: el.offsetHeight, l: Math.round(b.left), r: Math.round(b.right) },
        row: { w: Math.round(row.width), l: Math.round(row.left), r: Math.round(row.right) }, fs: cs.fontSize };
    });
    assert.ok(!m.missing, w + 'x' + h + ': the Help search field is on the page');
    const tag = w + 'x' + h;
    assert.ok(m.field.w <= m.row.w + 0.5, tag + ': the field is no wider than the row it sits in (' + m.field.w + ' in ' + m.row.w + ')');
    assert.ok(m.field.l >= m.row.l - 0.5 && m.field.r <= m.row.r + 0.5, tag + ': the field stays inside its row (' + m.field.l + '..' + m.field.r + ' in ' + m.row.l + '..' + m.row.r + ')');
    assert.ok(m.field.h >= 44, tag + ': the field clears the 44px touch target (' + m.field.h + 'px)');
    assert.equal(m.fs, '16px', tag + ': the field keeps the 16px that stops iOS zooming in (' + m.fs + ')');
    rows.push(tag + ': field ' + m.field.w + 'x' + m.field.h + ' inside a ' + m.row.w + 'px row, ' + m.fs);
  }
  assert.deepEqual((errors || []).filter(e => /error/i.test(String(e))), [], 'no page errors');
  console.log('PASS the Help search field fits its row and clears the touch target at every size\n  ' + rows.join('\n  '));
});
