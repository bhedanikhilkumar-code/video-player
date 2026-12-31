// Round 8705: at 200% zoom the CSS viewport a 320-wide phone has left is 160x284, and two fixed rows were wider
// than the screen. Measured before this change, big text on: the ask card's Cancel chip sat at l=-57 r=27 - 57px
// off the left edge, 27px of an 84px button visible, and on a phone there is no Escape key, so the only way out
// was the backdrop tap; the car stage's prev sat at -53..-9 and next at 169..213, entirely off the screen, in a
// plain flex row with no overflow, so they could not be reached at all. Both rows wrap now, and the ask card's
// chips take a line each rather than shrinking below their label.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c,errors}) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await p.setViewportSize({ width: 160, height: 284 });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  const vw = await p.evaluate(() => innerWidth);
  assert.equal(vw, 160, 'the viewport really is 160 CSS px wide (' + vw + ')');

  const audit = (sel) => p.evaluate((s) => {
    const root = document.querySelector(s); if (!root) return { missing: s };
    const rr = root.getBoundingClientRect();
    const bad = []; const all = [];
    root.querySelectorAll('button,.chip,input').forEach(el => {
      const b = el.getBoundingClientRect(); if (b.width <= 0 || b.height <= 0) return;
      const rg = document.createRange(); rg.selectNodeContents(el); const rects = Array.from(rg.getClientRects());
      const labelFits = rects.length ? rects.every(r => r.left >= b.left - 0.5 && r.right <= b.right + 0.5 && r.top >= b.top - 0.5 && r.bottom <= b.bottom + 0.5) : true;
      const onScreen = b.left >= -0.5 && b.right <= innerWidth + 0.5 && b.top >= -0.5 && b.bottom <= innerHeight + 0.5;
      const row = { id: el.id || (el.textContent || '').trim().slice(0, 12), l: Math.round(b.left), r: Math.round(b.right),
        top: Math.round(b.top), bottom: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height),
        onScreen, labelFits, min: Math.round(Math.min(b.width, b.height)) };
      all.push(row);
      if (!onScreen || !labelFits || row.min < 44) bad.push(row);
    });
    return { root: [Math.round(rr.left), Math.round(rr.top), Math.round(rr.width), Math.round(rr.height)],
      cardInside: rr.top >= -0.5 && rr.bottom <= innerHeight + 0.5 && rr.left >= -0.5 && rr.right <= innerWidth + 0.5,
      bad, all };
  }, sel);

  const rows = [];
  for (const big of [false, true]) {
    await p.evaluate(b => document.documentElement.classList.toggle('big-text', b), big);
    const tag = big ? 'big text' : 'normal text';
    // the ask card: both chips on screen, and the whole card inside the viewport
    await p.evaluate(() => { window.vpAsk('Rename this clip to what?', 'Evening set', {}); });
    await p.waitForTimeout(400);
    const ask = await audit('#vpAskBg');
    assert.ok(ask.cardInside, tag + ': the ask card is wholly inside the viewport (' + JSON.stringify(ask.root) + ')');
    assert.deepEqual(ask.bad, [], tag + ': every ask-card control is on screen, 44+ both ways, label inside its box');
    rows.push(tag + ' ask: card ' + ask.root[2] + 'x' + ask.root[3] + ' inside, ' + ask.all.length + ' controls all on screen: ' + ask.all.map(x => x.id + '@' + x.l + '..' + x.r).join(', '));
    await p.evaluate(() => { const b = document.getElementById('vpAskBg'); if (b) b.remove(); });
    await p.waitForTimeout(150);
    // the car stage: all five transport controls on screen, and the exit chip reachable
    await p.evaluate(() => { const e = document.getElementById('carBtn287'); e.scrollIntoView({ block: 'center' }); });
    await p.waitForTimeout(300);
    const pt = await p.evaluate(() => { const e = document.getElementById('carBtn287'); const r = e.getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; });
    await p.mouse.move(pt.x, pt.y); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(900);
    const car = await audit('#vpCar287');
    const transport = car.all.filter(x => /car-(prev|back|play|fwd|next)/.test(x.id) || /⏮|−10|▶|\+10|⏭/.test(x.id));
    assert.ok(transport.length >= 5, tag + ': five transport controls were measured (' + transport.length + ')');
    for (const t of transport) {
      assert.ok(t.onScreen, tag + ': ' + t.id + ' is wholly on screen (' + t.l + '..' + t.r + ' of ' + vw + ')');
      assert.ok(t.min >= 44, tag + ': ' + t.id + ' clears 44px (' + t.w + 'x' + t.h + ')');
      assert.ok(t.labelFits, tag + ': ' + t.id + ' keeps its label inside its box');
    }
    // the exit chip is the way out of the mode: it must be reachable, on screen or by scrolling the stage itself
    const exit = await p.evaluate(() => {
      const ov = document.getElementById('vpCar287'); const el = ov.querySelector('.car-exit');
      const before = el.getBoundingClientRect();
      const inside0 = before.top >= 0 && before.bottom <= innerHeight;
      ov.scrollTop = ov.scrollHeight;
      const after = el.getBoundingClientRect();
      return { inside0, insideAfterScroll: after.top >= 0 && after.bottom <= innerHeight, scroll: ov.scrollHeight - ov.clientHeight, bottom0: Math.round(before.bottom), vh: innerHeight };
    });
    // Round 8706 took the 31px: the exit is on screen with the stage at its top, and the stage no longer scrolls
    assert.ok(exit.inside0, tag + ': the exit chip is on screen without scrolling (' + JSON.stringify(exit) + ')');
    assert.equal(exit.scroll, 0, tag + ': the car stage needs no scrolling at 200% zoom (' + exit.scroll + 'px)');
    rows.push(tag + ' car: transport all on screen (' + transport.map(t => t.w + 'x' + t.h).join(' ') + '), stage scroll ' + exit.scroll + 'px, exit ' + (exit.inside0 ? 'on screen without scrolling' : 'reached by scrolling to ' + exit.bottom0 + '/' + exit.vh));
    await p.evaluate(() => { const ov = document.getElementById('vpCar287'); if (ov) { ov.scrollTop = 0; ov.querySelector('.car-exit').click(); } });
    await p.waitForTimeout(500);
  }
  assert.deepEqual((errors || []).filter(e => /error/i.test(String(e))), [], 'no page errors');
  console.log('PASS at 200% zoom both rows stay on the screen\n  ' + rows.join('\n  '));
});
