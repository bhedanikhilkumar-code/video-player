// Round 13058 (worker 8): the docked card's height cap uses 100dvh, which does not know the keyboard is open. At a top
// corner the card hangs from the top, so with a 300px keyboard on a 360x640 screen it ran to 426 while the keyboard's
// top edge was at 340 - its seek bar and tools row sat behind the keyboard, where no scroll of the page reaches them.
// Measured on the base: card 8..426, keyboard top 340.
// Asserted: with the keyboard open and the card at a top corner, the card's bottom edge is at or above the keyboard's
// top edge, and with the keyboard closed the card is its usual height.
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
  await p.waitForTimeout(1200);
  const g = await p.evaluate(() => { const e = document.getElementById('miniGrip302'); const b = e.getBoundingClientRect(); return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) }; });
  const to = await p.evaluate(() => ({ x: Math.round(window.innerWidth * 0.12), y: Math.round(window.innerHeight * 0.08) }));
  await p.mouse.move(g.x, g.y); await p.mouse.down();
  for (let i = 1; i <= 6; i++) { await p.mouse.move(g.x + (to.x - g.x) * i / 6, g.y + (to.y - g.y) * i / 6); await p.waitForTimeout(60); }
  await p.mouse.up(); await p.waitForTimeout(900);
  const read = () => p.evaluate(() => { const d = document.getElementById('playerDock'), b = d.getBoundingClientRect();
    const kb = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--vp-kb')) || 0;
    return { top: Math.round(b.top), bottom: Math.round(b.bottom), height: Math.round(b.height), kb: Math.round(kb),
      kbTop: Math.round(window.innerHeight - kb), vh: window.innerHeight, cls: document.documentElement.className.split(/\s+/).filter((x) => /^mini-c-/.test(x)).join(' ') }; });
  const closed = await read();
  assert.ok(closed.top < 100, 'the card is not at the top after the drag (top ' + closed.top + ')');
  assert.ok(closed.height > 300, 'keyboard closed: the card is not its usual height - ' + closed.height + ' tall');
  await p.evaluate(() => { const vv = window.visualViewport; try { Object.defineProperty(vv, 'height', { configurable: true, get: () => window.innerHeight - 300 }); } catch (e) {} vv.dispatchEvent(new Event('resize')); window.dispatchEvent(new Event('resize')); });
  await p.waitForTimeout(900);
  const open = await read();
  assert.ok(open.kb >= 290, 'the keyboard did not register (--vp-kb ' + open.kb + ')');
  assert.ok(open.bottom <= open.kbTop + 1, 'with the keyboard open the card runs behind it - card ' + open.top + '..' + open.bottom + ' against a keyboard top at ' + open.kbTop);
  console.log('PASS closed ' + JSON.stringify(closed));
  console.log('PASS open   ' + JSON.stringify(open));
});
