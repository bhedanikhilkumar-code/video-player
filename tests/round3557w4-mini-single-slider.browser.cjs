/* Round 3557: the mini dock carried two working progress sliders - #miniProg280 under the frame and the
   bottom strip - both seeking and both painting progress, and the one carrying the ARIA was the invisible
   one at 1.13:1. The bottom strip is the dock's single slider now. This proves the move on one element:
   the role and aria values, the arrow-key seek, the drag, and that the retired element is not rendered and
   its role is not duplicated in the dock. */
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
  await p.waitForFunction(() => Number(document.getElementById('seek').value) >= 9, null, { timeout: 30000 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { window.scrollTo(0, 3000); window.dispatchEvent(new Event('scroll')); });
  await p.waitForFunction(() => document.getElementById('playerDock').classList.contains('is-mini'), null, { timeout: 6000 });
  await p.waitForTimeout(600);

  const shape = await p.evaluate(() => {
    const bar = document.getElementById('miniBar');
    const old = document.getElementById('miniProg280');
    const dock = document.getElementById('playerDock');
    const sliders = [...dock.querySelectorAll('[role="slider"]')].filter((e) => e.offsetWidth > 0 || e.offsetHeight > 0);
    return {
      role: bar.getAttribute('role'), tabIndex: bar.tabIndex,
      min: bar.getAttribute('aria-valuemin'), max: bar.getAttribute('aria-valuemax'),
      now: bar.getAttribute('aria-valuenow'), text: bar.getAttribute('aria-valuetext'),
      label: bar.getAttribute('aria-label'),
      oldRendered: !!(old && (old.offsetWidth || old.offsetHeight)),
      oldExists: !!old,
      sliderCount: sliders.length, sliderIds: sliders.map((e) => e.id || e.className),
      dockH: Math.round(dock.getBoundingClientRect().height),
      frameH: Math.round(document.getElementById('frameBox').getBoundingClientRect().height)
    };
  });
  console.log('SHAPE ' + JSON.stringify(shape));
  assert.equal(shape.role, 'slider', 'the bottom strip is the dock slider');
  assert.equal(shape.tabIndex, 0, 'and it can be reached by keyboard');
  assert.equal(shape.min, '0'); assert.equal(shape.max, '100');
  assert.ok(shape.label && shape.label.length > 3, 'it names itself for assistive tech (' + shape.label + ')');
  assert.equal(shape.oldExists, false, 'the retired #miniProg280 is not created at all');
  assert.equal(shape.oldRendered, false, 'and nothing renders in its place');
  assert.equal(shape.sliderCount, 1, 'exactly one slider is reachable in the dock (' + JSON.stringify(shape.sliderIds) + ')');

  // keyboard: focus the strip and step forward twice
  const before = Number(shape.now);
  await p.evaluate(() => document.getElementById('miniBar').focus());
  await p.keyboard.press('ArrowRight');
  await p.waitForTimeout(250);
  const afterOne = await p.evaluate(() => ({ now: Number(document.getElementById('miniBar').getAttribute('aria-valuenow')), text: document.getElementById('miniBar').getAttribute('aria-valuetext'), seek: Number(document.getElementById('seek').value) }));
  await p.keyboard.press('ArrowRight');
  await p.waitForTimeout(250);
  const afterTwo = await p.evaluate(() => ({ now: Number(document.getElementById('miniBar').getAttribute('aria-valuenow')), seek: Number(document.getElementById('seek').value) }));
  console.log('KEYS ' + JSON.stringify({ before, afterOne, afterTwo }));
  assert.ok(afterOne.now > before, 'ArrowRight moves the value forward (' + before + ' -> ' + afterOne.now + ')');
  assert.ok(afterTwo.now > afterOne.now, 'and again (' + afterOne.now + ' -> ' + afterTwo.now + ')');
  assert.ok(/\/ /.test(afterOne.text || ''), 'aria-valuetext reads as a time pair (' + afterOne.text + ')');
  assert.ok(Math.abs(afterOne.seek - afterOne.now) <= 2, 'the value matches the player\'s own position (' + afterOne.seek + ' vs ' + afterOne.now + ')');

  // drag: press at 20%, drag to 70%, release
  const box = await p.evaluate(() => { const r = document.getElementById('miniBar').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  const send = (type, x) => p.evaluate(([type, x, y]) => {
    document.getElementById('miniBar').dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 4, pointerType: 'touch', isPrimary: true }));
  }, [type, x, box.y + box.h / 2]);
  await send('pointerdown', box.x + box.w * 0.2);
  await p.waitForTimeout(150);
  const tap = await p.evaluate(() => Number(document.getElementById('seek').value));
  await send('pointermove', box.x + box.w * 0.7);
  await send('pointerup', box.x + box.w * 0.7);
  await p.waitForTimeout(400);
  const dragged = await p.evaluate(() => ({ seek: Number(document.getElementById('seek').value), now: Number(document.getElementById('miniBar').getAttribute('aria-valuenow')), fill: document.querySelector('#miniBar i').style.width }));
  console.log('DRAG ' + JSON.stringify({ tap, dragged }));
  assert.ok(Math.abs(tap - 20) <= 4, 'a tap seeks where it lands (' + tap + ')');
  assert.ok(Math.abs(dragged.seek - 70) <= 5, 'a drag scrubs to where the finger leaves (' + dragged.seek + ')');
  assert.ok(Math.abs(dragged.now - Math.round(dragged.seek)) <= 2, 'aria-valuenow follows the drag (' + dragged.now + ' vs ' + dragged.seek + ')');
  assert.ok(parseFloat(dragged.fill) > 60 && parseFloat(dragged.fill) < 80, 'the fill follows too (' + dragged.fill + ')');
  assert.deepEqual(errors, []);
  console.log('PASS 3557: one slider in the mini dock, keyboard and drag both drive it, aria follows');
});
