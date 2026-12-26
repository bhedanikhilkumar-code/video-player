// Round 8715: at 200% zoom the break card is 261px tall on a 284px screen, but it is anchored 80px up from the
// bottom edge, so it sat at top -56: the heading and the sentence were above the top edge and the person saw a
// lone "Got it" chip with no idea what it was for. Measured before: card 128x261 at -56..204, chip at 137..185.
// Below 200px the card now hangs from the top edge with a ceiling, so it is wholly on screen and still readable.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c,errors}) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const show = async () => {
    await p.evaluate(() => { if (typeof window.__vpRestCardDemo === 'function') window.__vpRestCardDemo(); });
    await p.waitForTimeout(900);
  };
  // The page never goes quiet (6,860 mutations in 60s), so a position is taken once four readings agree.
  const settle = async () => {
    const snap = () => p.evaluate(() => { const e = document.getElementById('vpBreak'); if (!e) return '';
      const b = e.getBoundingClientRect(); return [Math.round(b.left),Math.round(b.top),Math.round(b.width),Math.round(b.height)].join(','); });
    let last = null, same = 0;
    for (let i = 0; i < 30 && same < 4; i++) { const s = await snap(); if (s === last) same++; else { same = 0; last = s; } await p.waitForTimeout(90); }
    return same >= 4;
  };
  const read = () => p.evaluate(() => {
    const card = document.getElementById('vpBreak');
    if (!card) return { missing: true };
    const b = card.getBoundingClientRect();
    const inside = (r) => r.top >= -0.5 && r.bottom <= innerHeight + 0.5 && r.left >= -0.5 && r.right <= innerWidth + 0.5;
    const head = card.querySelector('h3'), para = card.querySelector('p'), chip = card.querySelector('button');
    const one = (el) => { if (!el) return null; const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
      return { text: (el.textContent || '').trim().slice(0, 40), w: Math.round(r.width), h: Math.round(r.height),
        t: Math.round(r.top), b: Math.round(r.bottom),
        inCard: r.top >= b.top - 0.5 && r.bottom <= b.bottom + 0.5 && r.left >= b.left - 0.5 && r.right <= b.right + 0.5,
        inView: inside(r), reachable: hit ? (hit === el || el.contains(hit)) : false,
        hit: hit ? (hit.id || hit.className || hit.tagName).toString().slice(0, 20) : null }; };
    const cs = getComputedStyle(card);
    return { vw: innerWidth, vh: innerHeight, css: { top: cs.top, bottom: cs.bottom, maxHeight: cs.maxHeight, overflowY: cs.overflowY }, rect: { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) },
      inView: inside(b), sh: card.scrollHeight, ch: card.clientHeight, head: one(head), para: one(para), chip: one(chip) };
  });
  const rows = [];

  // ---- 200% zoom: the whole card, heading included, is on screen ----
  await p.setViewportSize({ width: 160, height: 284 });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await show();
  const stable = await settle();
  const m = await read();
  assert.ok(stable, 'the card held still for four readings before it was measured');
  assert.ok(!m.missing, 'the break card is on the page');
  assert.equal(m.vw, 160, 'the viewport is 160 CSS px wide (' + m.vw + ')');
  assert.ok(m.inView, 'the whole card is on screen (' + JSON.stringify(m.rect) + ')');
  assert.ok(m.rect.t >= -0.5, 'it does not hang above the top edge (top ' + m.rect.t + ')');
  assert.ok(m.rect.t >= 4 && m.rect.t <= 20, 'it hangs from the top edge rather than landing there by accident (top ' + m.rect.t + ', css top ' + m.css.top + ')');
  assert.notEqual(m.css.maxHeight, 'none', 'and it carries a ceiling so it can never outgrow the screen (' + m.css.maxHeight + ')');
  assert.ok(m.head && m.head.inCard && m.head.inView, 'the heading is inside the card and on screen (' + JSON.stringify(m.head) + ')');
  assert.ok(m.head.text.length > 0, 'and it still says what the card is for (' + (m.head && m.head.text) + ')');
  assert.ok(m.para && m.para.inView, 'the sentence is on screen too');
  assert.ok(m.chip && m.chip.inCard && m.chip.inView, 'the button is inside the card and on screen (' + JSON.stringify(m.chip) + ')');
  assert.ok(m.chip.h >= 44, 'the button still clears 44px (' + m.chip.h + ')');
  assert.ok(m.chip.reachable, 'and it is the thing under its own centre (' + m.chip.hit + ')');
  assert.ok(m.sh <= m.ch + 1, 'the card\'s content fits its box (' + m.sh + ' in ' + m.ch + ')');
  rows.push('160x284: card ' + m.rect.w + 'x' + m.rect.h + ' at ' + m.rect.t + '..' + m.rect.b + ', heading "' + m.head.text + '" at ' + m.head.t + '..' + m.head.b + ', button ' + m.chip.w + 'x' + m.chip.h + ' reachable');

  // ---- the wider sizes are untouched: still anchored above the bottom ----
  for (const [w, h] of [[320, 568], [390, 844]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325);
    await show();
    const s = await settle();
    const x = await read();
    assert.ok(s, w + 'x' + h + ': the card held still for four readings');
    assert.ok(x.inView, w + 'x' + h + ': the card is on screen (' + JSON.stringify(x.rect) + ')');
    assert.ok(x.head && x.head.inView, w + 'x' + h + ': the heading is on screen');
    assert.ok(x.chip && x.chip.reachable, w + 'x' + h + ': the button is tappable (' + (x.chip && x.chip.hit) + ')');
    assert.ok(x.rect.b <= x.vh - 40, w + 'x' + h + ': and it is still anchored above the bottom edge (bottom ' + x.rect.b + ' of ' + x.vh + ')');
    rows.push(w + 'x' + h + ': card ' + x.rect.w + 'x' + x.rect.h + ' at ' + x.rect.t + '..' + x.rect.b + ', heading on screen, button tappable');
  }
  assert.deepEqual((errors || []).filter(e => /error/i.test(String(e))), [], 'no page errors');
  console.log('PASS the break card fits the screen at 200% zoom\n  ' + rows.join('\n  '));
});
