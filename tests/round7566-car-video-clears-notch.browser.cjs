// Round 7566: the docked video in car mode clears a notched phone's top safe area.
// The video is placed 12px from the top, which on a phone with a camera housing is inside the notch strip -
// measured top 12 against a 47px top inset, so the top 35px of the picture sat behind it. The overlay's
// measured padding already follows the video, so lifting the video lifts the controls with it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c }) => {
  const cdp = await c.newCDPSession(p);
  const inset = async (i) => { await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: i }); await p.waitForTimeout(350); };
  const dump = () => p.evaluate(() => {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
    document.body.appendChild(probe); const cs = getComputedStyle(probe);
    const ins = { t: parseFloat(cs.paddingTop), b: parseFloat(cs.paddingBottom) }; probe.remove();
    const dock = document.getElementById('playerDock').getBoundingClientRect();
    const ov = document.getElementById('vpCar287');
    const items = [];
    ov.querySelectorAll('button, input').forEach((el) => {
      const b = el.getBoundingClientRect();
      if (!b.width || !b.height) return;
      items.push({ id: el.id || el.className, top: Math.round(b.top), bottom: Math.round(b.bottom), inView: b.top >= 0 && b.bottom <= innerHeight });
    });
    return { vh: innerHeight, ins, dockTop: Math.round(dock.top), dockBottom: Math.round(dock.bottom), items };
  });
  const openCarWithVideo = async () => {
    await p.evaluate(() => document.getElementById('carBtn287').click());
    await p.waitForTimeout(500);
    await p.evaluate(() => {
      document.getElementById('vpCar287').classList.add('car-with-video432');
      document.documentElement.classList.add('car-video432');
      window.__vpCarVideo432 = true; dispatchEvent(new Event('scroll'));
    });
    await p.waitForTimeout(1100);
  };
  await p.setViewportSize({ width: 390, height: 844 });
  await inset({ top: 47, bottom: 34, left: 0, right: 0 });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(400);
  await openCarWithVideo();
  const notched = await dump();
  assert.ok(notched.ins.t >= 40, `the notched phone reports a top inset (${notched.ins.t})`);
  assert.ok(notched.dockTop >= notched.ins.t, `the docked video starts below the notch strip, not at 12px (top ${notched.dockTop}, inset ${notched.ins.t})`);
  const firstControl = Math.min.apply(null, notched.items.map((i) => i.top));
  assert.ok(firstControl >= notched.dockBottom, `the controls still start under the video (first control ${firstControl}, video bottom ${notched.dockBottom})`);
  const cut = notched.items.filter((i) => !i.inView).map((i) => i.id);
  assert.deepEqual(cut, [], `every control is still on screen with the video lifted (${cut.join(', ')})`);
  await p.evaluate(() => document.querySelector('#vpCar287 .car-exit').click());
  await p.waitForTimeout(300);

  // Without a notch the video keeps its usual place.
  await inset({ top: 0, bottom: 0, left: 0, right: 0 });
  await openCarWithVideo();
  const plain = await dump();
  assert.ok(plain.dockTop <= 16, `without an inset the video sits at its usual 12px (top ${plain.dockTop})`);
  await p.evaluate(() => document.querySelector('#vpCar287 .car-exit').click());
  console.log('PASS the car-mode video clears a notched phone\'s top safe area and keeps its place without one');
});
