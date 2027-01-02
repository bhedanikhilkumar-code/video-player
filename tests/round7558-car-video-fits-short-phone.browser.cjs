// Round 7558: car mode fits a short landscape phone with the video showing too.
// Round 7551 fitted the controls, but with the video up the overlay still reserved 264px for it, so on a
// 568x320 phone every control - Exit included - sat past the bottom edge (Exit at 402..458) and the flex
// column squashed the volume slider to 16px instead of scrolling. The video keeps a smaller slice of a short
// screen, the title gives way to it, and the column no longer shrinks.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c }) => {
  const dump = () => p.evaluate(() => {
    const ov = document.getElementById('vpCar287');
    const items = [];
    ov.querySelectorAll('button, input').forEach((el) => {
      const b = el.getBoundingClientRect();
      if (!b.width || !b.height) return;
      const cx = Math.min(Math.max(b.left + b.width / 2, 1), innerWidth - 1), cy = Math.min(Math.max(b.top + b.height / 2, 1), innerHeight - 1);
      const hitEl = document.elementFromPoint(cx, cy);
      items.push({ id: el.id || el.className, w: Math.round(b.width), h: Math.round(b.height), top: Math.round(b.top), bottom: Math.round(b.bottom),
        own: !!(hitEl && (hitEl === el || el.contains(hitEl))),
        inView: b.top >= 0 && b.bottom <= innerHeight });
    });
    const cs = getComputedStyle(ov);
    return { vh: innerHeight, padTop: cs.paddingTop, items };
  });
  for (const [w, h] of [[568, 320], [844, 390]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(400);
    await p.evaluate(() => document.getElementById('carBtn287').click());
    await p.waitForTimeout(600);
    // The state car mode is in whenever a YouTube video is playing: the docked video is placed at the top of
    // the screen and the overlay makes room for it. Both halves of that state are set, so a control hidden
    // behind the video would be caught.
    await p.evaluate(() => {
      document.getElementById('vpCar287').classList.add('car-with-video432');
      document.documentElement.classList.add('car-video432');
      window.__vpCarVideo432 = true;
      dispatchEvent(new Event('scroll'));
    });
    await p.waitForTimeout(700);
    const d = await dump();
    assert.ok(parseFloat(d.padTop) < 200, `the video keeps a slice of a short screen, not 264px (${d.padTop})`);
    const cut = d.items.filter((i) => !i.inView).map((i) => i.id + ' ' + i.top + '..' + i.bottom);
    assert.deepEqual(cut, [], `every car-mode control is fully on screen with the video up at ${w}x${h} (cut off: ${cut.join(', ')})`);
    const blind = d.items.filter((i) => !i.own).map((i) => i.id);
    assert.deepEqual(blind, [], `every control takes its own touch with the video up at ${w}x${h} (covered: ${blind.join(', ')})`);
    const exit = d.items.find((i) => /car-exit/.test(i.id));
    assert.ok(exit && exit.h >= 44, `Exit stays a finger-sized target with the video up at ${w}x${h} (${exit && exit.h}px)`);
    const vol = d.items.find((i) => /car-vol/.test(i.id));
    assert.ok(vol && vol.h >= 24, `the volume slider is not squashed with the video up at ${w}x${h} (${vol && vol.h}px tall)`);
    const play = d.items.find((i) => /car-play/.test(i.id));
    assert.ok(play && play.w >= 64, `play stays large with the video up at ${w}x${h} (${play && play.w}px)`);
    await p.evaluate(() => document.querySelector('#vpCar287 .car-exit').click());
    await p.waitForTimeout(300);
  }
  console.log('PASS car mode fits a short landscape phone with the video showing, Exit included');
});
