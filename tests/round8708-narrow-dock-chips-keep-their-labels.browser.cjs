// Round 8708: at 200% zoom on a 320-wide phone the dock is 144px wide, and its chips were held to
// white-space:nowrap, so any label longer than its chip spilled out of it. Measured at 160x284: with big text on,
// five did - "Stop at end of video" 162px of text in a 126px chip, "Open on YouTube" 145, "Mark as watched" 139,
// "Copy summary" 129, and "Mini: standard" 120 in 126 at the edge; at normal text two of them spilled.
// The chips wrap their text now and grow downwards, which the tools row can take because it is already a vertical
// scroller. The 44px floor stays: a wrapped chip is taller, never narrower.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c,errors}) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const audit = () => p.evaluate(() => {
    const d = document.getElementById('playerDock'); const bar = document.getElementById('miniTools');
    if (!d || !bar || !d.classList.contains('is-mini')) return { missing: true };
    const dr = d.getBoundingClientRect();
    const controls = [];
    bar.querySelectorAll('button,.chip').forEach(el => {
      const b = el.getBoundingClientRect(); if (b.width <= 0 || b.height <= 0) return;
      const rg = document.createRange(); rg.selectNodeContents(el); const rects = Array.from(rg.getClientRects());
      const labelFits = rects.length ? rects.every(r => r.left >= b.left - 0.5 && r.right <= b.right + 0.5 && r.top >= b.top - 0.5 && r.bottom <= b.bottom + 0.5) : true;
      // the size is the laid-out box, not the transformed rect: the dock carries a sub-pixel transform that
      // reports a 44px chip as 43.83 and would read as a 43px control
      controls.push({ id: el.id || (el.textContent || '').trim().slice(0, 14), w: el.offsetWidth, h: el.offsetHeight,
        rectW: Math.round(b.width), rectH: Math.round(b.height), min: Math.min(el.offsetWidth, el.offsetHeight), labelFits });
    });
    return { vw: innerWidth, vh: innerHeight, dock: [Math.round(dr.left), Math.round(dr.top), Math.round(dr.width), Math.round(dr.height)],
      dockInside: dr.left >= -0.5 && dr.right <= innerWidth + 0.5 && dr.top >= -0.5 && dr.bottom <= innerHeight + 0.5,
      barH: Math.round(bar.getBoundingClientRect().height), barScroll: bar.scrollHeight,
      controls };
  });
  const openMini = async () => {
    await p.evaluate(() => { window.__vpCarVideo432 = true; window.dispatchEvent(new Event('scroll')); });
    await p.waitForTimeout(700);
    // the dock slides in: settle on four identical readings before measuring a position
    let last = null, same = 0;
    for (let i = 0; i < 40 && same < 4; i++) {
      const r = await p.evaluate(() => { const d = document.getElementById('playerDock'); if (!d) return null; const b = d.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)].join(','); });
      if (r === last) same++; else { same = 0; last = r; }
      await p.waitForTimeout(60);
    }
  };
  const closeMini = async () => {
    await p.evaluate(() => { window.__vpCarVideo432 = false; document.documentElement.classList.remove('car-video432'); window.dispatchEvent(new Event('scroll')); });
    await p.waitForTimeout(500);
  };
  const rows = [];
  for (const [w, h] of [[160, 284], [320, 568]]) {
    for (const big of [false, true]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(600);
      await p.evaluate(b => document.documentElement.classList.toggle('big-text', b), big);
      await p.reload();
      await p.waitForFunction(() => window.__vpMainOk325);
      await openMini();
      const m = await audit();
      assert.ok(!m.missing, w + 'x' + h + ': the mini dock is open');
      const tag = (big ? 'big text' : 'normal text') + ' ' + w + 'x' + h;
      // the dock's own height and bottom offset belong to another lane, so this round only requires it at the
      // size it is about; at 320x568 the rect is printed instead of asserted
      if (w <= 200) assert.ok(m.dockInside, tag + ': the dock is wholly inside the viewport (' + JSON.stringify(m.dock) + ')');
      for (const ctl of m.controls) {
        assert.ok(ctl.min >= 44, tag + ': ' + ctl.id + ' clears 44px both ways (' + ctl.w + 'x' + ctl.h + ', drawn ' + ctl.rectW + 'x' + ctl.rectH + ')');
        assert.ok(ctl.labelFits, tag + ': ' + ctl.id + ' keeps its label inside its own box');
      }
      assert.ok(m.barScroll > m.barH, tag + ': the tools row is still a scroller, so the rest is reachable (' + m.barScroll + ' in ' + m.barH + ')');
      rows.push(tag + ': ' + m.controls.length + ' chips, all 44+ both ways with their labels inside, row scrolls ' + m.barScroll + 'px in ' + m.barH + 'px, dock ' + m.dock[2] + 'x' + m.dock[3] + ' at y ' + m.dock[1] + ' (inside viewport: ' + m.dockInside + ')');
      await closeMini();
    }
  }
  assert.deepEqual((errors || []).filter(e => /error/i.test(String(e))), [], 'no page errors');
  console.log('PASS the narrow dock keeps every chip and every label\n  ' + rows.join('\n  '));
});
