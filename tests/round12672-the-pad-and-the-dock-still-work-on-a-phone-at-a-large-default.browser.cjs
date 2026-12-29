// Round 12672 (worker 8): a guard for two surfaces that were measured clean and had no guard of their own.
// 1. The gesture pad's three gestures at a 32px default: a swipe up changes the volume, a swipe right seeks forward, and
//    a press-and-hold borrows 2x speed - each answering in its own flash, and the flash staying inside the pad's box.
// 2. The mini dock's transport at the same size: #miniTools is a 104px window onto 796px of tools, so the volume control is
//    only reachable by scrolling the strip; the guard scrolls it and checks that control lands inside the dock's own box.
//    (It measures #miniVol, the dock's volume control - not #seek, which is the main player's bar, thousands of pixels up
//    the page once the dock is docked. The message used to say seek bar, which claimed coverage that did not exist.)
// Both are measured facts from tonight, written down so a later change cannot break them silently.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Page.enable');
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await cdp.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 32 } });
  await p.setViewportSize({ width: 360, height: 640 });
  // the app sets its `playing` flag from a YouTube onStateChange message with info 1 (app-1 7248-7251), and the pad's
  // hold gesture bails on !playing - a stub without it makes a working hold look broken.
  await c.route('**youtube-nocookie.com/embed/**', (route) => route.fulfill({ status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");parent.postMessage(JSON.stringify({event:"onStateChange",info:1}),"*");parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100,playerState:1}}),"*");if(++n>=6)clearInterval(t);},300);</script>' }));
  const open = async () => {
    await boot(); await p.waitForTimeout(600);
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'); await p.click('#loadBtn');
    await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 9000 });
    await p.waitForTimeout(1100);
    await p.evaluate(() => { document.getElementById('gesturePad').scrollIntoView({ block: 'center', behavior: 'instant' }); });
    let prev = '', same = 0;
    for (let i = 0; i < 10 && same < 2; i++) { await p.waitForTimeout(300);
      const sig = await p.evaluate(() => { const g = document.getElementById('gesturePad'); const r = g.getBoundingClientRect(); return Math.round(r.top) + ',' + Math.round(r.height); });
      if (sig === prev) same++; else { same = 0; prev = sig; } }
    return p.evaluate(() => { const r = document.getElementById('gesturePad').getBoundingClientRect();
      return { cx: Math.round((r.left + r.right) / 2), cy: Math.round((r.top + r.bottom) / 2), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right),
        navBottom: Math.round((document.getElementById('featBand') || document.querySelector('.feat-nav')).getBoundingClientRect().bottom) }; });
  };
  const read = () => p.evaluate(() => { const f = document.getElementById('gpFlash'), m = document.getElementById('gpMsg');
    const pad = document.getElementById('gesturePad').getBoundingClientRect(), fr = f ? f.getBoundingClientRect() : null;
    return { flash: f ? f.textContent : '', msg: m ? m.textContent : '',
      flashInPad: fr ? (fr.left >= pad.left - 1 && fr.right <= pad.right + 1 && fr.top >= pad.top - 1 && fr.bottom <= pad.bottom + 1) : null }; });
  const drag = async (x0, y0, x1, y1) => {
    // park the pointer away from the pad and let the previous gesture's pointer state clear, or the next pointerdown is
    // swallowed by the pad's own multi-gesture guard (measured: the second drag left the first drag's flash in place)
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5, button: 'none' });
    await p.waitForTimeout(400);
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x0, y: y0, button: 'left', clickCount: 1 });
    for (let i = 1; i <= 6; i++) { await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: Math.round(x0 + (x1 - x0) * i / 6), y: Math.round(y0 + (y1 - y0) * i / 6), button: 'left' }); await p.waitForTimeout(25); }
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x1, y: y1, button: 'left', clickCount: 1 });
    await p.waitForTimeout(250);
    return read();
  };
  let geo = await open();
  assert.ok(geo.top >= geo.navBottom - 1, 'the pad sits clear of the sticky header where the app places it (top ' + geo.top + ', header bottom ' + geo.navBottom + ')');
  const vol = await drag(geo.cx, geo.cy + 60, geo.cx, geo.cy - 60);
  assert.ok(/Volume|volume|%/.test(vol.flash + ' ' + vol.msg), 'a swipe up on the pad changes the volume at a 32px default (the pad said "' + vol.flash + '" / "' + vol.msg + '")');
  assert.ok(vol.flashInPad, 'the volume flash stays inside the pad (' + vol.flash + ')');
  geo = await open();
  const seek = await drag(geo.cx - 60, geo.cy, geo.cx + 90, geo.cy);
  assert.ok(/^\+\d+s$/.test(seek.flash.trim()), 'a swipe right on the pad seeks forward at a 32px default (the pad said "' + seek.flash + '" / "' + seek.msg + '")');
  assert.ok(seek.flashInPad, 'the seek flash stays inside the pad (' + seek.flash + ')');
  geo = await open();
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: geo.cx, y: geo.cy, button: 'left', clickCount: 1 });
  await p.waitForTimeout(700);
  const hold = await read();
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: geo.cx, y: geo.cy, button: 'left', clickCount: 1 });
  assert.ok(/2\u00d7|2x/.test(hold.flash + ' ' + hold.msg), 'a press-and-hold on the pad borrows 2x speed at a 32px default (the pad said "' + hold.flash + '" / "' + hold.msg + '")');
  assert.ok(hold.flashInPad, 'the speed flash stays inside the pad (' + hold.flash + ')');
  // the dock's transport: only reachable by scrolling the tools strip, and it lands inside the dock's own box
  await p.evaluate(() => { window.scrollTo({ top: Math.round(document.documentElement.scrollHeight * 0.5), behavior: 'instant' }); window.dispatchEvent(new Event('scroll')); });
  let docked = null;
  for (let i = 0; i < 12; i++) { await p.waitForTimeout(300); docked = await p.evaluate(() => { const d = document.getElementById('playerDock'); const r = d.getBoundingClientRect(); return { mini: d.classList.contains('is-mini'), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) }; }); if (docked.mini) break; }
  assert.ok(docked && docked.mini, 'the dock is docked before the transport is measured');
  const strip = await p.evaluate(() => { const t = document.getElementById('miniTools'); if (!t) return null; t.scrollTop = t.scrollHeight;
    const v = document.getElementById('miniVol'), d = document.getElementById('playerDock'), r = d.getBoundingClientRect(), b = v ? v.getBoundingClientRect() : null;
    return { scrollH: t.scrollHeight, clientH: t.clientHeight, scrollTop: t.scrollTop, seek: b ? Math.round(b.top) + '..' + Math.round(b.bottom) : 'none', dock: Math.round(r.top) + '..' + Math.round(r.bottom),
      inDock: b ? (b.top >= r.top - 1 && b.bottom <= r.bottom + 1) : null, seekW: b ? Math.round(b.width) : 0, seekH: b ? Math.round(b.height) : 0 }; });
  assert.ok(strip, 'the dock has a tools strip to scroll');
  assert.ok(strip.scrollTop > 0, 'the tools strip scrolls at a 32px default (scrollTop ' + strip.scrollTop + ' of ' + strip.scrollH + ' in a ' + strip.clientH + 'px window)');
  assert.ok(strip.inDock, 'the volume control lands inside the dock once the strip is scrolled (vol ' + strip.seek + ' against the dock ' + strip.dock + ')');
  assert.ok(strip.seekH >= 44, 'the volume control keeps its 44px touch height (' + strip.seekW + 'x' + strip.seekH + ')');
  console.log('PASS: pad gestures at 32px - volume "' + vol.flash + '", seek "' + seek.flash + '", hold "' + hold.flash + '", all inside the pad; dock transport reachable after scrolling the strip to ' + strip.scrollTop + ' of ' + strip.scrollH + ', vol ' + strip.seek + ' inside the dock ' + strip.dock);
});
