// Round 7609: the ask card keeps its field and its buttons when the screen loses height to a keyboard.
// The card is where a person types something they care about - a name, a backup code - so the field and both
// buttons have to stay on screen while it is up. This shrinks the layout viewport, which is what a keyboard does
// on a phone that resizes the page; a keyboard that only covers the visual viewport cannot be emulated here and
// is called out as such rather than pretended.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const cdp = await c.newCDPSession(p);
  const read = () => p.evaluate(() => {
    const d = document.getElementById('vpAskBg');
    const card = d && d.querySelector('.vp-ask-card');
    const i = d && d.querySelector('.vp-ask-in');
    const r = card ? card.getBoundingClientRect() : null;
    const ir = i ? i.getBoundingClientRect() : null;
    const btns = [...(d ? d.querySelectorAll('button') : [])].map(b => { const q = b.getBoundingClientRect(); return { label: (b.textContent || '').trim(), top: Math.round(q.top), bottom: Math.round(q.bottom), inside: q.top >= -1 && q.bottom <= innerHeight + 1 }; });
    return { ih: innerHeight, card: r ? { top: Math.round(r.top), bottom: Math.round(r.bottom) } : null,
      cardInside: r ? (r.top >= -1 && r.bottom <= innerHeight + 1) : null,
      input: ir ? { top: Math.round(ir.top), bottom: Math.round(ir.bottom), inside: ir.top >= -1 && ir.bottom <= innerHeight + 1 } : null,
      value: i ? i.value : null, focused: i ? document.activeElement === i : null, btns };
  });
  await p.setViewportSize({ width: 390, height: 844 });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate(() => { window.vpAsk('Name this look', '', {}); });
  await p.waitForTimeout(400);
  await p.evaluate(() => { const i = document.querySelector('#vpAskBg .vp-ask-in'); i.focus(); i.value = 'Evening set'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.waitForTimeout(300);
  const before = await read();
  assert.equal(before.input.inside, true, 'the field is on screen before anything covers it');

  // A keyboard-sized loss of height, twice: a normal phone and a short one.
  for (const h of [400, 300]) {
    await p.setViewportSize({ width: 390, height: h });
    await p.waitForTimeout(700);
    const now = await read();
    assert.equal(now.cardInside, true, `the card is fully on screen at ${h} tall (${JSON.stringify(now.card)})`);
    assert.equal(now.input.inside, true, `the field stays on screen at ${h} tall (${JSON.stringify(now.input)})`);
    assert.equal(now.focused, true, `and keeps the cursor at ${h} tall`);
    assert.equal(now.value, 'Evening set', `with what was typed at ${h} tall`);
    for (const b of now.btns) {
      if (!b.label) continue;
      assert.equal(b.inside, true, `the ${JSON.stringify(b.label)} button stays on screen at ${h} tall (${b.top}..${b.bottom} of ${h})`);
    }
  }

  console.log('PASS the ask card keeps its field, its text and both buttons on screen when the page loses height to a keyboard');
});
