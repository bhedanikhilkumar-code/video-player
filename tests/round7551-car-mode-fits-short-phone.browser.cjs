// Round 7551: car mode fits a short landscape phone, Exit included.
// The car overlay centres a fixed-size column, so on a 568x320 phone (an iPhone SE on its side) the Exit
// button ran 13px past the bottom edge: the one control a driver needs was half off the screen, and Escape
// is not available on a phone. Short viewports get a tighter column, and the overlay scrolls as a last resort.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const dump = () => p.evaluate(() => {
    const ov = document.getElementById('vpCar287');
    const items = [];
    ov.querySelectorAll('button, input').forEach((el) => {
      const b = el.getBoundingClientRect();
      if (!b.width || !b.height) return;
      const cx = Math.min(Math.max(b.left + b.width / 2, 1), innerWidth - 1), cy = Math.min(Math.max(b.top + b.height / 2, 1), innerHeight - 1);
      const hitEl = document.elementFromPoint(cx, cy);
      items.push({ id: el.id || el.className, w: Math.round(b.width), h: Math.round(b.height),
        top: Math.round(b.top), bottom: Math.round(b.bottom),
        own: !!(hitEl && (hitEl === el || el.contains(hitEl))),
        inView: b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth });
    });
    return { vh: innerHeight, items };
  });
  for (const [w, h] of [[568, 320], [390, 844]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(500);
    await p.evaluate(() => document.getElementById('carBtn287').click());
    await p.waitForTimeout(700);
    const d = await dump();
    assert.ok(d.items.length >= 7, `car mode shows its controls on ${w}x${h} (${d.items.length})`);
    const cut = d.items.filter((i) => !i.inView).map((i) => i.id + ' ' + i.top + '..' + i.bottom);
    assert.deepEqual(cut, [], `every car-mode control is fully on screen at ${w}x${h} (cut off: ${cut.join(', ')})`);
    const blind = d.items.filter((i) => !i.own).map((i) => i.id);
    assert.deepEqual(blind, [], `every car-mode control takes its own touch at ${w}x${h} (covered: ${blind.join(', ')})`);
    const exit = d.items.find((i) => /car-exit/.test(i.id));
    assert.ok(exit && exit.h >= 44, `the Exit button is still a finger-sized target at ${w}x${h} (${exit && exit.h}px tall)`);
    const play = d.items.find((i) => /car-play/.test(i.id));
    assert.ok(play && play.w >= 64, `the play button is still large at ${w}x${h} (${play && play.w}px)`);
    // Leave car mode through its own button, by touch.
    const box = await p.locator('#vpCar287 .car-exit').boundingBox();
    const cdp = await c.newCDPSession(p);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(500);
    assert.equal(await p.evaluate(() => !!document.getElementById('vpCar287')), false, `Exit closes car mode by touch at ${w}x${h}`);
  }
  console.log('PASS car mode fits a short landscape phone with every control, Exit included, on screen and tappable');
});
