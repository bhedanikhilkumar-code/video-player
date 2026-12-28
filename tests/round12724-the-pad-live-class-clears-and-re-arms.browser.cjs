// Round 12724 (worker 8): a guard for the class that hides the mini dock while the gesture pad is on screen.
// Round 12663 added it: an IntersectionObserver on #gesturePad toggles html.pad-live and a rule hides #playerDock while it is
// set. A class that never cleared would hide the dock for good - the failure nobody would connect to a round about pad halves -
// and nothing guarded that. Measured before this guard existed, at 360x640 and after a rotation to 640x360: the class clears
// when the pad leaves the screen and re-arms when it comes back. This guard holds those six states.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Page.enable');
  await c.route('**youtube-nocookie.com/embed/**', (route) => route.fulfill({ status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");if(++n>=6)clearInterval(t);},300);</script>' }));
  const read = async () => p.evaluate(() => {
    const d = document.getElementById('playerDock'), pad = document.getElementById('gesturePad');
    const vis = (el) => el ? el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : null;
    const pr = pad && pad.getBoundingClientRect();
    return { live: document.documentElement.classList.contains('pad-live'), dockVis: vis(d), padVis: vis(pad),
      mini: d ? d.classList.contains('is-mini') : null, padTop: pr && Math.round(pr.top), padBottom: pr && Math.round(pr.bottom), vw: innerWidth };
  });
  // the dock and the card animate in, so no reading counts until three consecutive ones agree
  const settle = async () => { let prev = '', same = 0; for (let i = 0; i < 14 && same < 3; i++) { await p.waitForTimeout(300); const s = JSON.stringify(await read()); if (s === prev) same++; else { same = 0; prev = s; } } return JSON.parse(prev); };
  const padInto = async () => { await p.evaluate(() => { const g = document.getElementById('gesturePad'); g.style.scrollMarginTop = '95px'; g.scrollIntoView({ block: 'center', behavior: 'instant' }); window.dispatchEvent(new Event('scroll')); }); };
  const padAway = async () => { await p.evaluate(() => { window.scrollTo({ top: Math.round(document.documentElement.scrollHeight * 0.5), behavior: 'instant' }); window.dispatchEvent(new Event('scroll')); }); };
  const rotate = async (w, h) => { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(400); await p.evaluate(() => window.dispatchEvent(new Event('resize'))); };

  await p.setViewportSize({ width: 360, height: 640 });
  await boot(); await p.waitForTimeout(500);
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 30000 });
  await p.waitForTimeout(1200);

  await padAway();
  const away = await settle();
  assert.equal(away.mini, true, 'the dock should be in its mini state before the pad is measured (is-mini ' + away.mini + ')');
  assert.equal(away.live, false, 'pad-live is set while the pad is off screen (pad at ' + away.padTop + ')');
  assert.equal(away.dockVis, true, 'the mini dock is not painted while the pad is off screen');

  await padInto();
  const shown = await settle();
  assert.equal(shown.live, true, 'pad-live is not set while the pad is on screen (pad ' + shown.padTop + '..' + shown.padBottom + ' of 640)');
  assert.equal(shown.dockVis, false, 'the mini dock is still painted while the pad is on screen');

  await rotate(640, 360);
  const turned = await settle();
  assert.equal(turned.live, false, 'pad-live stuck after a rotation took the pad off screen (pad at ' + turned.padTop + ')');
  assert.equal(turned.dockVis, true, 'the dock stayed hidden after a rotation (pad at ' + turned.padTop + ')');

  await rotate(360, 640);
  const back = await settle();
  assert.equal(back.live, true, 'pad-live did not re-arm when the pad came back on screen after a rotation (pad ' + back.padTop + '..' + back.padBottom + ')');
  assert.equal(back.dockVis, false, 'the dock is painted while the pad is back on screen');

  await padAway();
  const gone = await settle();
  assert.equal(gone.live, false, 'pad-live did not clear when the pad was scrolled away again');
  assert.equal(gone.dockVis, true, 'the dock did not come back when the pad was scrolled away again');
  console.log('PASS the pad-live class clears on a rotation and re-arms when the pad returns (360x640 and 640x360)');
});
