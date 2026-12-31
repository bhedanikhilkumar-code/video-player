// Round 10030 (worker 8): on a phone held sideways with a notch, the dock's left edge ran off the screen. Chrome can be
// told the safe-area insets, so this measures the dock against them. At 568x320 with left and right insets of 44, the
// dock measured left gap -12px and right gap 60px: it hung 12px past the left edge, which on a real device is under the
// notch, because its width is min(520px, calc(100vw - 32px)) and that calc never subtracts the side insets while its
// right offset does. The video preview is what ran off, in the picture taken at the time.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Page.enable');
  // Round 10033 (worker 8): this guard claims a phone, so it runs in the phone's pointer state. A mouse-driven
  // harness reports (hover: hover) and (pointer: fine), which is not the device the claim is about; the numbers below
  // were read in both states and are identical (dock box, body padding, time pill and all 25 dock buttons), so this
  // states the state rather than changing the reading.
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const NOTCH = { top: 0, bottom: 21, left: 44, right: 44 };   // a phone held sideways: notch one side, home indicator below
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: NOTCH });
  await p.setViewportSize({ width: 568, height: 320 });
  await c.route('**youtube-nocookie.com/embed/**', (route) => route.fulfill({ status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");if(++n>=6)clearInterval(t);},300);</script>' }));
  await boot(); await p.waitForTimeout(600);
  const insets = await p.evaluate(() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;height:env(safe-area-inset-left,0px);width:env(safe-area-inset-bottom,0px)'; document.body.appendChild(d); const cs = getComputedStyle(d); const o = { left: cs.height, bottom: cs.width }; d.remove(); return o; });
  assert.ok(Math.abs(parseFloat(insets.left) - 44) < 1, 'the browser is reporting a 44px side inset (' + insets.left + ')');
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 9000 });
  await p.waitForTimeout(1000);
  await p.evaluate(() => { window.scrollTo({ top: Math.round(document.documentElement.scrollHeight * 0.5), behavior: 'instant' }); window.dispatchEvent(new Event('scroll')); });
  let prev = '', same = 0;
  for (let i = 0; i < 14 && same < 3; i++) { await p.waitForTimeout(300);
    const sig = await p.evaluate(() => { const d = document.getElementById('playerDock'); const r = d.getBoundingClientRect(); return Math.round(r.width) + 'x' + Math.round(r.height) + '@' + Math.round(r.bottom); });
    if (sig === prev) same++; else { same = 0; prev = sig; } }
  const m = await p.evaluate(() => {
    const d = document.getElementById('playerDock'), r = d.getBoundingClientRect();
    return { vw: innerWidth, vh: innerHeight, left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height),
      bottom: Math.round(r.bottom), gapLeft: Math.round(r.left), gapRight: Math.round(innerWidth - r.right), gapBelow: Math.round(innerHeight - r.bottom) };
  });
  assert.ok(m.gapLeft >= 44 - 1, 'the dock clears the notch on its left (left gap ' + m.gapLeft + 'px of a 44px inset, dock ' + m.w + 'x' + m.h + ' in ' + m.vw + 'x' + m.vh + ')');
  assert.ok(m.gapRight >= 44 - 1, 'the dock clears the inset on its right (right gap ' + m.gapRight + 'px of a 44px inset)');
  assert.ok(m.gapBelow >= 21 - 1, 'the dock clears the home indicator below it (gap ' + m.gapBelow + 'px of a 21px inset)');
  assert.ok(m.left >= 0 && m.right <= m.vw, 'the dock is inside the screen (' + m.left + '..' + m.right + ' of ' + m.vw + ')');
  console.log('PASS with a sideways notch: dock ' + m.w + 'x' + m.h + ', left gap ' + m.gapLeft + ', right gap ' + m.gapRight + ', below ' + m.gapBelow + ', inside the screen ' + m.left + '..' + m.right + ' of ' + m.vw);
});
