// Round 8706: at 200% zoom (160x284 on a 320-wide phone) the car stage's transport row took three lines, 176px,
// because every rule held its buttons at a 48px floor - and that pushed the exit chip to bottom 307 of a 284px
// screen, reachable only by scrolling the stage. 44 is the standard touch minimum and 48 is the app's own
// preference above it, so the one width where space is scarcest is where the preference yields: at 44 with a 2px
// gap the row takes two lines, 94px, and the exit is back on screen with nothing to scroll.
// The rule lives in the static sheet on purpose: the car stage's own rule block is assembled in script and none
// of its media rules reach the document - measured by reading document.styleSheets, where the only car-row rule
// present was the plain one.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c,errors}) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const openCar = async () => {
    await p.evaluate(() => { const e = document.getElementById('carBtn287'); if (e) e.scrollIntoView({ block: 'center' }); });
    await p.waitForTimeout(300);
    const pt = await p.evaluate(() => { const e = document.getElementById('carBtn287'); const r = e.getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; });
    await p.mouse.move(pt.x, pt.y); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(900);
  };
  const closeCar = async () => { await p.evaluate(() => { const ov = document.getElementById('vpCar287'); if (ov) ov.querySelector('.car-exit').click(); }); await p.waitForTimeout(500); };
  const measure = () => p.evaluate(() => {
    const ov = document.getElementById('vpCar287'); if (!ov) return { open: false };
    const controls = [];
    ov.querySelectorAll('button,input[type=range]').forEach(el => {
      const b = el.getBoundingClientRect(); if (b.width <= 0 || b.height <= 0) return;
      const rg = document.createRange(); rg.selectNodeContents(el); const rects = Array.from(rg.getClientRects());
      const labelFits = rects.length ? rects.every(r => r.left >= b.left - 0.5 && r.right <= b.right + 0.5 && r.top >= b.top - 0.5 && r.bottom <= b.bottom + 0.5) : true;
      controls.push({ id: (el.className || el.type).toString().slice(0, 18), t: (el.textContent || '').trim().slice(0, 10),
        l: Math.round(b.left), r: Math.round(b.right), top: Math.round(b.top), bottom: Math.round(b.bottom),
        w: Math.round(b.width), h: Math.round(b.height), min: Math.round(Math.min(b.width, b.height)),
        onScreen: b.left >= -0.5 && b.right <= innerWidth + 0.5 && b.top >= -0.5 && b.bottom <= innerHeight + 0.5, labelFits });
    });
    const row = ov.querySelector('.car-row').getBoundingClientRect();
    const ex = ov.querySelector('.car-exit').getBoundingClientRect();
    return { open: true, vw: innerWidth, vh: innerHeight, controls,
      rowH: Math.round(row.height),
      exitInside: ex.top >= -0.5 && ex.bottom <= innerHeight + 0.5, exitBottom: Math.round(ex.bottom),
      scrollTop: Math.round(ov.scrollTop), vScroll: ov.scrollHeight - ov.clientHeight, hScroll: ov.scrollWidth - ov.clientWidth };
  });
  const rows = [];
  // the narrow stage: everything on screen, the exit included, with nothing to scroll
  for (const big of [false, true]) {
    await p.setViewportSize({ width: 160, height: 284 });
    await p.waitForTimeout(600);
    await p.evaluate(b => document.documentElement.classList.toggle('big-text', b), big);
    const vw = await p.evaluate(() => innerWidth);
    assert.equal(vw, 160, 'the viewport really is 160 CSS px wide (' + vw + ')');
    await openCar();
    const m = await measure();
    assert.ok(m.open, 'the car stage opened at 160x284');
    assert.equal(m.scrollTop, 0, 'the stage is not scrolled when it opens');
    assert.equal(m.vScroll, 0, (big ? 'big text' : 'normal text') + ': the stage needs no vertical scrolling (' + m.vScroll + 'px)');
    assert.equal(m.hScroll, 0, (big ? 'big text' : 'normal text') + ': the stage needs no sideways scrolling (' + m.hScroll + 'px)');
    assert.ok(m.exitInside, (big ? 'big text' : 'normal text') + ': the exit chip is wholly on screen without scrolling (bottom ' + m.exitBottom + ' of ' + m.vh + ')');
    for (const ctl of m.controls) {
      assert.ok(ctl.onScreen, (big ? 'big text' : 'normal text') + ': ' + ctl.id + ' is wholly on screen (' + ctl.l + '..' + ctl.r + ')');
      assert.ok(ctl.min >= 44, (big ? 'big text' : 'normal text') + ': ' + ctl.id + ' clears 44px both ways (' + ctl.w + 'x' + ctl.h + ')');
      assert.ok(ctl.labelFits, (big ? 'big text' : 'normal text') + ': ' + ctl.id + ' keeps its label inside its own box');
    }
    rows.push((big ? 'big text' : 'normal text') + ' 160x284: row ' + m.rowH + 'px, stage scroll 0/0, exit bottom ' + m.exitBottom + '/' + m.vh + ', ' +
      m.controls.map(x => x.w + 'x' + x.h).join(' '));
    await closeCar();
  }
  // and the short landscape stage that was already at zero stays at zero
  for (const big of [false, true]) {
    await p.setViewportSize({ width: 480, height: 240 });
    await p.waitForTimeout(600);
    await p.evaluate(b => document.documentElement.classList.toggle('big-text', b), big);
    await openCar();
    const m = await measure();
    assert.ok(m.open, 'the car stage opened at 480x240');
    assert.equal(m.vScroll, 0, (big ? 'big text' : 'normal text') + ': 480x240 still needs no scrolling (' + m.vScroll + 'px)');
    assert.ok(m.exitInside, (big ? 'big text' : 'normal text') + ': 480x240 keeps the exit chip on screen');
    for (const ctl of m.controls) assert.ok(ctl.min >= 44, '480x240: ' + ctl.id + ' still clears 44px (' + ctl.w + 'x' + ctl.h + ')');
    rows.push((big ? 'big text' : 'normal text') + ' 480x240: row ' + m.rowH + 'px, stage scroll 0, exit bottom ' + m.exitBottom + '/' + m.vh);
    await closeCar();
  }
  assert.deepEqual((errors || []).filter(e => /error/i.test(String(e))), [], 'no page errors');
  console.log('PASS the narrow car stage keeps every control and its exit on screen with nothing to scroll\n  ' + rows.join('\n  '));
});
