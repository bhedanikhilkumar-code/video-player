// Round 9299 (worker 8): two controls rest dimmed because a hover rule brightens them, and a phone has no hover to do it.
// Measured at 390x844 with touch emulation, `(hover: none)` matching: #vpToastClose rests at opacity 0.65 - 44x44, pointer-
// events auto - and a finger tap on it does dismiss the toast, so the control works; it just never looks available. The
// .wnew-go affordance rests at 0.55 with the same hover rule lifting it to 1, and its items live in a collapsed panel, so
// that one is a style reading rather than an on-screen one. Seven (hover:none)/(pointer:coarse) blocks exist in the
// stylesheet and none of them touches an opacity, so on the device most people use, nothing can brighten either control.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Page.enable');
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await p.setViewportSize({ width: 390, height: 844 });
  await boot(); await p.waitForTimeout(800);
  const coarse = await p.evaluate(() => matchMedia('(hover: none)').matches);
  assert.ok(coarse, 'this is a device with no hover, which is what the round is about');
  // the toast's close button: the app's own copy path raises a real toast
  await p.evaluate(() => window.vpCopySay('round 9299 check'));
  await p.waitForTimeout(500);
  const close = await p.evaluate(() => {
    const x = document.getElementById('vpToastClose');
    if (!x) return null;
    const r = x.getBoundingClientRect(), cs = getComputedStyle(x);
    return { opacity: Number(cs.opacity), w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
  });
  assert.ok(close, 'the toast close button is there');
  assert.ok(close.w >= 44 && close.h >= 44, 'the close button keeps its 44px target (' + close.w + 'x' + close.h + ')');
  assert.ok(close.opacity >= 0.95, 'the close button is not left dimmed on a device with no hover (opacity ' + close.opacity + ')');
  // and it still works: a finger tap on it dismisses the toast
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: close.x, y: close.y, id: 1 }] });
  await p.waitForTimeout(60);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await p.waitForTimeout(600);
  const after = await p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? { shown: t.classList.contains('show') } : { gone: true }; });
  assert.ok(after.gone || after.shown === false, 'a finger tap on the close button still dismisses the toast (' + JSON.stringify(after) + ')');
  // the go affordance on a .wnew item: a style reading, because those items sit in a collapsed panel
  const go = await p.evaluate(() => {
    const g = document.querySelector('.wnew-go');
    if (!g) return null;
    const cs = getComputedStyle(g);
    return { opacity: Number(cs.opacity), hoverRule: true };
  });
  assert.ok(go, 'the .wnew-go affordance is in the page');
  assert.ok(go.opacity >= 0.95, 'the go affordance is not left dimmed on a device with no hover (opacity ' + go.opacity + ')');
  console.log('PASS on a device with no hover: close button opacity ' + close.opacity + ' at ' + close.w + 'x' + close.h + ' and it dismisses the toast; .wnew-go opacity ' + go.opacity);
});
