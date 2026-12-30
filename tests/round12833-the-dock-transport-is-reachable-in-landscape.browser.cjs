// Round 12833 (worker 8): the dock's transport in landscape. 12672 locked the transport's reachability into a guard, but only at
// 360x640 with a 32px default, where #miniTools is a 104px window onto 796px of tools and #miniVol lands inside the dock once the
// strip is scrolled. Landscape was never measured: at 640x360 the strip is a 64px window onto 948px of tools at a 32px default
// (708 at 16px), and the dock is 153 tall. Measured on the tip: at rest #miniVol sits at 1090, far below the dock (191..344);
// scrolled to the strip's end (scrollTop 884 of 948) it sits at 206, inside the dock, and at 16px the same (851 at rest, 207 at
// the end of 708). So the transport is reachable in landscape too, and this guard says so before someone assumes otherwise.
// The control is the dock's own volume control (#miniVol), not #seek: #seek is the main player's bar, thousands of pixels up the
// page once the dock is docked, and reading it would have measured nothing about the dock.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Page.enable');
  await c.route('**youtube-nocookie.com/embed/**', (route) => route.fulfill({ status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");if(++n>=6)clearInterval(t);},300);</script>' }));
  const read = async () => p.evaluate(() => {
    const d = document.getElementById('playerDock'), t = document.getElementById('miniTools'), v = document.getElementById('miniVol');
    const dr = d.getBoundingClientRect(), vr = v ? v.getBoundingClientRect() : null;
    return { mini: d.classList.contains('is-mini'), dock: { top: Math.round(dr.top), bottom: Math.round(dr.bottom), h: Math.round(dr.height) },
      strip: { clientH: t.clientHeight, scrollH: t.scrollHeight, scrollTop: Math.round(t.scrollTop) },
      vol: vr && { top: Math.round(vr.top), bottom: Math.round(vr.bottom), h: Math.round(vr.height), w: Math.round(vr.width),
        insideDock: vr.top >= dr.top - 1 && vr.bottom <= dr.bottom + 1, vis: v.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) } };
  });
  const settle = async () => { let prev = '', same = 0; for (let i = 0; i < 14 && same < 3; i++) { await p.waitForTimeout(300); const s = JSON.stringify(await read()); if (s === prev) same++; else { same = 0; prev = s; } } return JSON.parse(prev); };
  for (const fs of [32, 16]) {
    await cdp.send('Page.setFontSizes', { fontSizes: { standard: fs, fixed: fs } });
    await p.setViewportSize({ width: 640, height: 360 });
    await boot(); await p.waitForTimeout(500);
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    await p.click('#loadBtn');
    await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 9000 });
    await p.waitForTimeout(1000);
    // the dock has to be docked before the transport means anything
    await p.evaluate(() => { window.scrollTo({ top: Math.round(document.documentElement.scrollHeight * 0.5), behavior: 'instant' }); window.dispatchEvent(new Event('scroll')); });
    for (let i = 0; i < 12; i++) { await p.waitForTimeout(300); if ((await read()).mini) break; }
    const atRest = await settle();
    assert.equal(atRest.mini, true, 'the dock is docked before the transport is measured at ' + fs + 'px');
    assert.ok(atRest.strip.scrollH > atRest.strip.clientH, 'the strip is a window onto more tools than it shows at ' + fs + 'px (' + atRest.strip.clientH + ' of ' + atRest.strip.scrollH + ')');
    assert.equal(atRest.vol.insideDock, false, 'at rest the volume control is below the dock at ' + fs + 'px (' + atRest.vol.top + ' against ' + atRest.dock.top + '..' + atRest.dock.bottom + ')');
    await p.evaluate(() => { const t = document.getElementById('miniTools'); t.scrollTop = t.scrollHeight; t.dispatchEvent(new Event('scroll')); });
    const scrolled = await settle();
    assert.ok(scrolled.vol.insideDock, 'the volume control lands inside the dock once the strip is scrolled at ' + fs + 'px (vol ' + scrolled.vol.top + '..' + scrolled.vol.bottom + ' against the dock ' + scrolled.dock.top + '..' + scrolled.dock.bottom + ')');
    assert.ok(scrolled.vol.h >= 44, 'the volume control keeps its 44px touch height at ' + fs + 'px (' + scrolled.vol.w + 'x' + scrolled.vol.h + ')');
    assert.ok(scrolled.vol.vis, 'the volume control is painted at ' + fs + 'px');
    console.log('PASS landscape 640x360 at ' + fs + 'px: strip ' + scrolled.strip.scrollTop + ' of ' + scrolled.strip.scrollH + ' in a ' + scrolled.strip.clientH + 'px window, volume ' + scrolled.vol.top + '..' + scrolled.vol.bottom + ' inside the dock ' + scrolled.dock.top + '..' + scrolled.dock.bottom);
  }
});
