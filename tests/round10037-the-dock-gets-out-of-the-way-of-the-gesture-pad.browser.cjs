// Round 10037 (worker 8): at a large default the gesture pad and the mini dock cannot both be on the screen.
// Measured at 360x640 with the dock docked: the sticky header's bottom is at 79 and the dock's top at 195, so the band
// between them is 116px while the pad is 360 tall - no scroll position shows the whole pad. At 320x568 the band is 83
// and at 390x844 it is 320, so the pad does not fit at any of the three widths. At the 16px default the band is 148
// against a 107 pad, which fits only because the pad is small.
// The pad is the surface a person is using when it is on screen; the dock is a mini player for the video they paused to
// use it, so the dock gets out of the way while the pad is up. With the dock out of the way the band is the header's
// bottom to the bottom of the screen: 489 at 320x568, 561 at 360x640, 765 at 390x844 at the 32px default, and 502/574 at
// the 16px one, all of which hold the pad.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Page.enable');
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await c.route('**youtube-nocookie.com/embed/**', (route) => route.fulfill({ status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");if(++n>=6)clearInterval(t);},300);</script>' }));
  const read = () => p.evaluate(() => {
    const pad = document.getElementById('gesturePad'), dock = document.getElementById('playerDock');
    const nav = document.getElementById('featBand') || document.querySelector('.feat-nav');
    const pr = pad.getBoundingClientRect(), nr = nav ? nav.getBoundingClientRect() : null, ds = dock ? getComputedStyle(dock) : null;
    return { vh: innerHeight, padTop: Math.round(pr.top), padH: Math.round(pr.height), padW: Math.round(pr.width),
      navBottom: nr ? Math.round(nr.bottom) : null,
      band: nr ? Math.round(innerHeight - nr.bottom) : null,
      dockMini: dock ? dock.classList.contains('is-mini') : null, dockVisibility: ds ? ds.visibility : null,
      dockPainted: dock ? dock.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : null,
      padLive: document.documentElement.classList.contains('pad-live') };
  });
  const settle = async (fn, ms) => { let prev = '', same = 0, m = null; for (let i = 0; i < 14 && same < 2; i++) { await p.waitForTimeout(ms || 300); m = await read(); const sig = JSON.stringify(m); if (sig === prev) same++; else { same = 0; prev = sig; } } return m; };
  for (const [w, h, fs] of [[320, 568, 32], [360, 640, 32], [390, 844, 32], [360, 640, 16]]) {
    await cdp.send('Page.setFontSizes', { fontSizes: { standard: fs, fixed: fs } });
    await p.setViewportSize({ width: w, height: h });
    await boot(); await p.waitForTimeout(600);
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'); await p.click('#loadBtn');
    await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 9000 });
    await p.waitForTimeout(1100);
    // dock it
    await p.evaluate(() => { window.scrollTo({ top: Math.round(document.documentElement.scrollHeight * 0.5), behavior: 'instant' }); window.dispatchEvent(new Event('scroll')); });
    let docked = null;
    for (let i = 0; i < 12; i++) { await p.waitForTimeout(300); docked = await read(); if (docked.dockMini) break; }
    assert.ok(docked && docked.dockMini, 'the dock is docked at ' + w + 'x' + h + ' before the pad is brought up');
    // bring the pad fully into the band
    await p.evaluate(() => { const g = document.getElementById('gesturePad'); const nav = document.getElementById('featBand') || document.querySelector('.feat-nav'); const y = g.getBoundingClientRect().top + window.scrollY - (nav.getBoundingClientRect().bottom + 6); window.scrollTo({ top: y, behavior: 'instant' }); });
    const m = await settle();
    assert.ok(m.padTop >= 0 && m.padTop < m.vh, 'the gesture pad is on screen at ' + w + 'x' + h + ' (top ' + m.padTop + ' of ' + m.vh + ')');
    assert.ok(m.dockVisibility === 'hidden' && m.dockPainted === false, 'the mini dock gets out of the way while the gesture pad is on screen at ' + w + 'x' + h + ' (dock visibility ' + m.dockVisibility + ', painted ' + m.dockPainted + ', pad-live ' + m.padLive + ')');
    assert.ok(m.padH <= m.band, 'the gesture pad fits the screen with the dock out of the way at ' + w + 'x' + h + ' at ' + fs + 'px (pad ' + m.padH + ' against a band of ' + m.band + ')');
    // and the dock comes back when the pad is gone
    await p.evaluate(() => { window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }); });
    const back = await settle();
    assert.ok(back.dockVisibility !== 'hidden', 'the mini dock comes back once the gesture pad is off screen at ' + w + 'x' + h + ' (visibility ' + back.dockVisibility + ', pad-live ' + back.padLive + ')');
    console.log('PASS ' + w + 'x' + h + ' at ' + fs + 'px: pad ' + m.padW + 'x' + m.padH + ' in a band of ' + m.band + ', dock hidden while the pad is up and back (' + back.dockVisibility + ') once it is off screen');
  }
});
