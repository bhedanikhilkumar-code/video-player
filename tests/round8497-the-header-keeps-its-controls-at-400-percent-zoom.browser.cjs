// Round 8497 (worker 4): at 400% zoom the header keeps every control inside the viewport.
//
// 400% zoom on a 390 px phone leaves a 98 CSS px viewport. Measured on bd75a297 at 98 px: .brand right 221 (its 200 px
// min-width floor), h1 right 168, .head-actions right 133, #skipLink right 99, #installBtn right 131, #simpleModeBtn
// right 133, #carBtn287 right 128 - every one of them past the right edge, with no scroller anywhere up the chain, so
// the control is simply not reachable. Only #langBtn (right 65) fitted.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 780 });
  await boot();
  await p.setViewportSize({ width: 98, height: 780 });
  await p.waitForTimeout(400);

  const out = await p.evaluate(() => {
    const vw = window.innerWidth;
    const names = ['#skipLink', '.brand', '.brand h1', '.head-actions', '#installBtn', '#simpleModeBtn', '#carBtn287', '#langBtn'];
    const rows = names.map((sel) => {
      const el = document.querySelector(sel);
      if (!el) return { sel, missing: true };
      const r = el.getBoundingClientRect();
      return { sel, left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width),
        outside: r.left < -0.5 || r.right > vw + 0.5 };
    });
    return { vw, rows, scrollWidth: document.scrollingElement.scrollWidth };
  });

  assert.equal(out.vw, 98, 'the viewport is 98 CSS px, which is 400% zoom on a 390 px phone: ' + out.vw);
  const missing = out.rows.filter((r) => r.missing).map((r) => r.sel);
  assert.deepEqual(missing, [], 'every control in the header is present at 98 px: ' + JSON.stringify(missing));
  const outside = out.rows.filter((r) => r.outside);
  assert.deepEqual(outside, [], 'every header control stays inside the 98 px viewport: ' + JSON.stringify(outside));
  assert.ok(out.scrollWidth <= out.vw + 1, 'and the page does not need to scroll sideways: ' + out.scrollWidth);
  console.log('round8497: at 98 px every header control is inside the viewport');
});
