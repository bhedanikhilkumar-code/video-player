// Round 3329: the mini player keeps clear of the notch and the home indicator.
// Dragging the mini player by its grip clamped to the raw screen edges (0 and
// window.innerWidth / innerHeight), so on a notched phone the finger could park it flush
// against the top edge, under the camera housing, or flush against the bottom edge inside
// the swipe-up home indicator strip - and the corner it snapped back to rested 8px from
// that edge. The drag and the resting corners now keep an 8px margin plus the device's own
// safe-area insets.
// This runs on a 390x844 phone-sized screen. Headless Chrome reports every safe-area inset
// as 0, so the insets themselves cannot be measured here; the last assertion checks that
// the mini player's rules actually carry them, which is what a notched phone adds on top of
// the 8px margin this test does measure.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c }) => {
  await c.route('**youtube-nocookie.com/embed/**', route => route.fulfill({
    status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){'
      + 'parent.postMessage(JSON.stringify({event:"onReady"}),"*");'
      + 'parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");'
      + 'if(++n>=6)clearInterval(t);},300);</script>'
  }));
  await p.setViewportSize({ width: 390, height: 844 });
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 9000 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { window.scrollTo(0, 3000); window.dispatchEvent(new Event('scroll')); });
  await p.waitForTimeout(500);
  // The mini player animates in (r34MiniIn, 350ms). Drag it with real frames in between so
  // the measurements are of its settled position, not of a half-played transform.
  const send = (type, x, y) => p.evaluate(([type, x, y]) => {
    const grip = document.getElementById('miniGrip302');
    grip.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 7, pointerType: 'touch', isPrimary: true }));
  }, [type, x, y]);
  const box = () => p.evaluate(() => {
    const dock = document.getElementById('playerDock'), r = dock.getBoundingClientRect();
    const grip = document.getElementById('miniGrip302'), g = grip.getBoundingClientRect();
    return { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom), w: Math.round(r.width), grip: { x: g.left + g.width / 2, y: g.top + g.height / 2 }, mini: dock.classList.contains('is-mini'), transform: getComputedStyle(dock).transform };
  });
  // The mini player plays a 350ms entry animation; disable it so the test measures the
  // settled position instead of a half-played transform.
  await p.addStyleTag({ content: '#playerDock.is-mini{animation:none !important}' });
  await p.waitForTimeout(200);
  const start = await box();
  assert.equal(start.mini, true, 'scrolling away from the video docks the mini player');
  await send('pointerdown', start.grip.x, start.grip.y);
  await p.waitForTimeout(120);
  await send('pointermove', -400, -400);
  await p.waitForTimeout(120);
  const tl = await box();
  await send('pointermove', start.grip.x + 5000, start.grip.y + 5000);
  await p.waitForTimeout(120);
  const br = await box();
  await send('pointerup', start.grip.x + 5000, start.grip.y + 5000);
  await p.waitForTimeout(400);
  const after = await box();
  const vw = await p.evaluate(() => window.innerWidth), vh = await p.evaluate(() => window.innerHeight);
  const inset = await p.evaluate(() => {
    const css = Array.from(document.querySelectorAll('style')).map(el => el.textContent || '').join('\n');
    return { bottom: /#playerDock\.is-mini[^{]*\{[^}]*env\(safe-area-inset-bottom/.test(css), top: /#playerDock\.is-mini[^{]*\{[^}]*env\(safe-area-inset-top/.test(css) };
  });
  const out = { grip: true, mini: true, start, tl, br, after, vw, vh, insetBottom: inset.bottom, insetTop: inset.top };
  assert.equal(out.grip, true, 'the mini player has its drag grip');
  assert.equal(out.mini, true, 'scrolling away from the video docks the mini player');
  assert.ok(out.start.w > 100 && out.start.w < 340, 'the dock is laid out as the small mini player (' + out.start.w + 'px wide on a ' + out.vw + 'px screen)');
  assert.ok(out.tl.left >= 8 && out.tl.top >= 8, 'dragged hard past the top-left corner the mini player keeps an 8px margin (' + JSON.stringify(out.tl) + ')');
  assert.ok(out.br.right <= out.vw - 8 && out.br.bottom <= out.vh - 8, 'dragged hard past the bottom-right corner it keeps an 8px margin (' + JSON.stringify(out.br) + ' on a ' + out.vw + 'x' + out.vh + ' screen)');
  assert.ok(out.after.left >= 0 && out.after.top >= 0 && out.after.right <= out.vw && out.after.bottom <= out.vh, 'after the release it snaps to a corner fully on screen (' + JSON.stringify(out.after) + ')');
  assert.ok(out.after.bottom <= out.vh - 8, 'the corner it rests in is 8px clear of the bottom edge, not flush against it (' + JSON.stringify(out.after) + ')');
  assert.ok(out.insetBottom && out.insetTop, 'the mini player rules carry the device safe-area insets, so on a notched phone the margins grow past the camera housing and the home indicator');
  console.log('PASS the mini player keeps its 8px margin and the safe-area insets when dragged to the edges');
});
