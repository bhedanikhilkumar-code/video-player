const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
// Round 3499: the sheet's Close is the one way out of a modal on a touch screen - it is pinned to the
// bottom of a card that scrolls - and it measured 41px tall, under the 44px line every other control
// in the app holds. It holds it now, and stays a real tap target where it is painted.

for (const [w, h] of [[390, 844], [320, 568]]) {
  await p.setViewportSize({ width: w, height: h });
  await p.waitForTimeout(400);
  await p.keyboard.press('?');
  await p.waitForTimeout(600);
  const m = await p.evaluate(() => {
    const ov = document.getElementById('scHelpOverlay');
    if (!ov || ov.hidden) return { open: false };
    const card = ov.querySelector('.sc-help-card');
    const close = document.getElementById('scHelpClose');
    const cb = card.getBoundingClientRect(), xb = close.getBoundingClientRect();
    const hit = document.elementFromPoint(Math.round(xb.left + xb.width / 2), Math.round(xb.top + xb.height / 2));
    return {
      open: true,
      h: Math.round(xb.height), w: Math.round(xb.width),
      onScreen: xb.top >= cb.top - 1 && xb.bottom <= cb.bottom + 1 && xb.top >= 0 && xb.bottom <= innerHeight,
      hitIsClose: !!(hit && (hit === close || close.contains(hit))),
      label: (close.textContent || '').trim(),
    };
  });
  const where = w + 'x' + h;
  assert.ok(m.open, 'the sheet did not open at ' + where);
  assert.ok(m.h >= 44, 'the sheet Close is ' + m.h + 'px tall at ' + where + ', under the app\'s 44px line');
  assert.ok(m.w >= 60, 'the sheet Close is only ' + m.w + 'px wide at ' + where);
  assert.ok(m.onScreen, 'the sheet Close is not inside the card at ' + where);
  assert.ok(m.hitIsClose, 'the point at the Close button\'s centre is not the button at ' + where);
  assert.ok(m.label.length > 2, 'the sheet Close has no label at ' + where);

  // and it still closes the sheet from where it is painted
  const pt = await p.evaluate(() => {
    const b = document.getElementById('scHelpClose').getBoundingClientRect();
    return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) };
  });
  await p.mouse.click(pt.x, pt.y);
  await p.waitForTimeout(350);
  const closed = await p.evaluate(() => { const ov = document.getElementById('scHelpOverlay'); return !ov || ov.hidden; });
  assert.ok(closed, 'tapping the sheet Close did not close it at ' + where);
}

assert.deepEqual(errors, []);
console.log('PASS: the sheet Close holds the app\'s 44px line at 390x844 and 320x568, sits inside the card, and closes the sheet by tap from where it is painted.');
});
