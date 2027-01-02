// Round 13008 (worker 8): the page reserves the docked player's height as a bottom padding, which is right only while
// the card sits at a bottom corner. The grip moves the card to any corner, and at a top corner the reservation stayed
// at the foot of the page: measured at 360x640 the card sat at top 8 with html.mini-c-tl, body padding-bottom was
// 430px and the document was exactly as tall as with the card at the bottom, so every page ended in 418px of empty
// band for a player that was overhead.
// Asserted: with the card dragged to a top corner the foot reservation is gone (12px page edge), while a bottom
// corner still keeps the full reservation.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Page.enable');
  await c.route('**youtube-nocookie.com/embed/**', (route) => route.fulfill({ status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){parent.postMessage(JSON.stringify({event:"onReady"}),"*");parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");if(++n>=6)clearInterval(t);},300);</script>' }));
  await p.setViewportSize({ width: 360, height: 640 });
  await boot(); await p.waitForTimeout(500);
  await p.evaluate(() => { try { localStorage.removeItem('vp-mini-corner.v1'); localStorage.removeItem('vp-mini-side.v1'); } catch (e) {} });
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 30000 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { window.scrollTo({ top: Math.round(document.documentElement.scrollHeight * 0.5), behavior: 'instant' }); window.dispatchEvent(new Event('scroll')); });
  await p.waitForFunction(() => document.getElementById('playerDock').classList.contains('is-mini'), null, { timeout: 6000 });
  let prev = '', same = 0;
  for (let i = 0; i < 16 && same < 3; i++) {
    await p.waitForTimeout(300);
    const sig = await p.evaluate(() => { const d = document.getElementById('playerDock'); const b = d.getBoundingClientRect();
      return [Math.round(b.width), Math.round(b.height), Math.round(b.top), getComputedStyle(document.body).paddingBottom].join('x'); });
    if (sig === prev) same++; else { same = 0; prev = sig; }
  }
  const read = () => p.evaluate(() => { const d = document.getElementById('playerDock'), b = d.getBoundingClientRect();
    const body = getComputedStyle(document.body), dockH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--vp-dock-h')) || 0;
    return { top: Math.round(b.top), bottom: Math.round(b.bottom), padBottom: Math.round(parseFloat(body.paddingBottom)), padTop: Math.round(parseFloat(body.paddingTop)),
      dockH: Math.round(dockH), cls: document.documentElement.className.split(/\s+/).filter((x) => /^mini-c-/.test(x)).join(' '), docH: document.documentElement.scrollHeight }; });
  const drag = async (fx, fy) => {
    const g = await p.evaluate(() => { const e = document.getElementById('miniGrip302'); const b = e.getBoundingClientRect(); return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) }; });
    const to = await p.evaluate(([fx, fy]) => ({ x: Math.round(window.innerWidth * fx), y: Math.round(window.innerHeight * fy) }), [fx, fy]);
    await p.mouse.move(g.x, g.y); await p.mouse.down();
    for (let i = 1; i <= 6; i++) { await p.mouse.move(g.x + (to.x - g.x) * i / 6, g.y + (to.y - g.y) * i / 6); await p.waitForTimeout(60); }
    await p.mouse.up(); await p.waitForTimeout(1000);
    return read();
  };
  const atBottom = await read();
  assert.ok(atBottom.padBottom >= atBottom.dockH, 'bottom corner: the foot reservation is gone while the card is at the bottom - padding-bottom ' + atBottom.padBottom + ' against a dock of ' + atBottom.dockH);
  const atTop = await drag(0.12, 0.08);
  assert.ok(/mini-c-t/.test(atTop.cls), 'the drag did not take the top corner (classes: ' + atTop.cls + ')');
  assert.ok(atTop.top < 100, 'the card is not at the top after the drag (top ' + atTop.top + ')');
  assert.ok(atTop.padBottom <= 20, 'top corner: the page still reserves the foot for a card that is overhead - padding-bottom ' + atTop.padBottom + ' with the card at top ' + atTop.top);
  console.log('PASS bottom ' + JSON.stringify(atBottom));
  console.log('PASS top    ' + JSON.stringify(atTop));
});
