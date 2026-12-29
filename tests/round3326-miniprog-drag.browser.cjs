// Round 3326: the mini player's progress bar follows a finger that drags it.
// The docked mini player's slim bar seeked on pointerdown only, so on a phone a tap
// jumped to that second but sliding along the bar did nothing: the time stayed where the
// finger first landed and the fill never followed. A drag now scrubs, the same way the
// full seek bar does, and releasing commits where the finger left.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c, errors }) => {
  await c.route('**youtube-nocookie.com/embed/**', route => route.fulfill({
    status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){'
      + 'parent.postMessage(JSON.stringify({event:"onReady"}),"*");'
      + 'parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");'
      + 'if(++n>=6)clearInterval(t);},300);</script>'
  }));
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 9000 });
  await p.waitForTimeout(1200);
  // Round 7637: the page's own scroll-behavior is smooth, so scrollTo animates over about half a second and
  // a fixed 500ms wait raced the animation - the dock appears when the player actually leaves the viewport,
  // which is the right behaviour, but the fixed sleep could measure before it. Wait for the dock itself.
  await p.evaluate(() => { window.scrollTo(0, 3000); window.dispatchEvent(new Event('scroll')); });
  await p.waitForFunction(() => document.getElementById('playerDock').classList.contains('is-mini'), null, { timeout: 6000 });
  await p.waitForTimeout(400);
  const docked = await p.evaluate(() => document.getElementById('playerDock').classList.contains('is-mini'));
  assert.equal(docked, true, 'scrolling away docks the player into the mini player');
  const box = await p.evaluate(() => { const r = document.getElementById('miniBar').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  assert.ok(box.w > 50, 'the mini progress bar is laid out (' + JSON.stringify(box) + ')');
  const send = (type, x) => p.evaluate(([type, x, y]) => {
    document.getElementById('miniBar').dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 3, pointerType: 'touch', isPrimary: true }));
  }, [type, x, box.y + box.h / 2]);
  await send('pointerdown', box.x + box.w * 0.2);
  await p.waitForTimeout(150);
  const afterTap = await p.evaluate(() => Number(document.getElementById('seek').value));
  await send('pointermove', box.x + box.w * 0.5);
  await send('pointermove', box.x + box.w * 0.7);
  await send('pointerup', box.x + box.w * 0.7);
  await p.waitForTimeout(300);
  const afterDrag = await p.evaluate(() => Number(document.getElementById('seek').value));
  assert.ok(Math.abs(afterTap - 20) <= 4, 'a tap seeks to where it lands (' + afterTap + ')');
  assert.ok(Math.abs(afterDrag - 70) <= 5, 'dragging the bar scrubs to where the finger leaves (' + afterDrag + ', still ' + afterTap + ' = the drag was ignored)');
  assert.deepEqual(errors, []);
  console.log('PASS the mini player progress bar scrubs while dragged');
});
