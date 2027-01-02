// Round 10031 (worker 8): while the on-screen keyboard is open the page reserved the dock's whole height, for a dock that
// is mostly behind the keyboard. Measured at 390x844 with a 320px keyboard: --vp-dock-h 418, body padding-bottom 430, the
// dock's top at 418 and the keyboard starting at 524 - so 106px of the dock was still visible above the keyboard while the
// page kept 524-430 = 94px to type into. The reservation is now that visible part plus the 12px gap.
// The keyboard here is faked through visualViewport, because Chrome cannot fake an IME. That is the API the app reads and
// its own handler sets --vp-kb and vp-kb-open from it, so the real code path runs - but a faked visual viewport proves
// nothing about a real keyboard, which also shifts the layout differently on Android. The assertion is on the computed
// reservation rather than on a picture, because 94px of visible page is the kind of thing a screenshot makes look fine.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Page.enable');
  // Round 10033 (worker 8): this guard claims a phone, so it runs in the phone's pointer state. A mouse-driven
  // harness reports (hover: hover) and (pointer: fine), which is not the device the claim is about; the numbers below
  // were read in both states and are identical (dock box, body padding, time pill and all 25 dock buttons), so this
  // states the state rather than changing the reading.
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await p.setViewportSize({ width: 390, height: 844 });
  await c.route('**youtube-nocookie.com/embed/**', (route) => route.fulfill({ status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");if(++n>=6)clearInterval(t);},300);</script>' }));
  await boot(); await p.waitForTimeout(600);
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 9000 });
  await p.waitForTimeout(1000);
  await p.evaluate(() => { window.scrollTo({ top: Math.round(document.documentElement.scrollHeight * 0.5), behavior: 'instant' }); window.dispatchEvent(new Event('scroll')); });
  let prev = '', same = 0;
  for (let i = 0; i < 14 && same < 3; i++) { await p.waitForTimeout(300);
    const sig = await p.evaluate(() => { const d = document.getElementById('playerDock'); const r = d.getBoundingClientRect(); return Math.round(r.width) + 'x' + Math.round(r.height); });
    if (sig === prev) same++; else { same = 0; prev = sig; } }
  const closed = await p.evaluate(() => ({ pad: parseFloat(getComputedStyle(document.body).paddingBottom), kb: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--vp-kb')) || 0 }));
  assert.equal(closed.kb, 0, 'no keyboard yet');
  assert.ok(closed.pad > 300, 'with no keyboard the page reserves the whole dock (' + closed.pad + ')');
  const KB = 320;
  await p.evaluate((kb) => {
    const vv = window.visualViewport;
    try { Object.defineProperty(vv, 'height', { configurable: true, get: () => window.innerHeight - kb }); } catch (e) {}
    try { Object.defineProperty(vv, 'offsetTop', { configurable: true, get: () => 0 }); } catch (e) {}
    vv.dispatchEvent(new Event('resize'));
    window.dispatchEvent(new Event('resize'));
  }, KB);
  await p.waitForTimeout(700);
  const m = await p.evaluate(() => {
    const d = document.getElementById('playerDock'), r = d.getBoundingClientRect();
    const kb = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--vp-kb')) || 0;
    const pad = parseFloat(getComputedStyle(document.body).paddingBottom);
    const keyboardTop = innerHeight - kb, dockTop = Math.round(r.top);
    return { kb, pad, dockTop, keyboardTop, sliver: Math.max(0, keyboardTop - dockTop), room: Math.round(keyboardTop - pad), cls: document.documentElement.className };
  });
  assert.ok(/vp-kb-open/.test(m.cls), 'the app took the keyboard (' + m.cls + ')');
  assert.ok(m.pad >= m.sliver - 1, 'the page still reserves the part of the dock that is above the keyboard (pad ' + m.pad + ' vs sliver ' + m.sliver + ')');
  assert.ok(m.pad <= m.sliver + 20, 'and no more than that plus the gap (pad ' + m.pad + ' vs sliver ' + m.sliver + ')');
  assert.ok(m.room >= 300, 'the page keeps room to type in (' + m.room + 'px of ' + m.keyboardTop + ' above the keyboard)');
  console.log('PASS with a ' + m.kb + 'px keyboard: dock top ' + m.dockTop + ', keyboard top ' + m.keyboardTop + ', sliver ' + m.sliver + ', reserved ' + m.pad + ' (was 430), page room ' + m.room + ' (was 94)');
});
