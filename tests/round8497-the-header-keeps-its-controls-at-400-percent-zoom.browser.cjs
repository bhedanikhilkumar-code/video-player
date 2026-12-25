// Round 8497 (worker 4): at 400% zoom the header keeps every control inside the viewport.
//
// 400% zoom on a 390 px phone leaves a 98 CSS px viewport. Measured on bd75a297 at 98 px: .brand right 221 (its 200 px
// min-width floor), h1 right 168, .head-actions right 133, #skipLink right 99, #installBtn right 131, #simpleModeBtn
// right 133, #carBtn287 right 128 - every one of them past the right edge, with no scroller anywhere up the chain, so
// the control is simply not reachable. Only #langBtn (right 65) fitted.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // Round 8509: the viewport is set BEFORE the page loads, because that is what 400% zoom is. Resizing a loaded page to
  // 98 px measures a reflow, and a reflow is not the state anybody is in - round 8497 passed this guard with a wordmark
  // wrapped one character per line, and a capture taken the way a person would take it showed it immediately.
  await p.setViewportSize({ width: 98, height: 780 });
  await boot();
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

  // Round 8509: inside the viewport is not the same as readable. Round 8497 passed this guard while the wordmark wrapped
  // to one character per line, because every control was inside 98 px. A heading is now allowed two lines or to be
  // visually hidden, and nothing else - a column of single characters is the shape this catches.
  const head = await p.evaluate(() => {
    const h1 = document.querySelector('.brand h1');
    if (!h1) return { missing: true };
    const r = h1.getBoundingClientRect();
    const cs = getComputedStyle(h1);
    const hidden = r.width <= 1 || r.height <= 1;
    return { w: Math.round(r.width), h: Math.round(r.height), fontSize: cs.fontSize, hidden };
  });
  assert.ok(!head.missing, 'the header wordmark is still in the page, hidden or not: ' + JSON.stringify(head));
  assert.ok(head.hidden || head.h < parseFloat(head.fontSize) * 1.6 * 2.5,
    'the wordmark is either hidden from sight or at most two lines at 98 px, not a column of single characters: ' + JSON.stringify(head));
  console.log('round8497: at 98 px every header control is inside the viewport');
});
