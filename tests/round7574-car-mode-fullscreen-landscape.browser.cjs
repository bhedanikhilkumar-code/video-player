// Round 7574: car mode takes the whole screen and asks for landscape on a phone.
// A phone on a dashboard mount is held sideways, and the browser's own chrome plus a rotating screen is what
// takes the controls away mid-drive. Opening car mode on a touch device now goes fullscreen and asks the
// browser to hold landscape; leaving car mode gives both back. Browsers that cannot do either (iPhone Safari
// has no page fullscreen, and Chrome only allows an orientation lock inside fullscreen) simply keep car mode
// as it was: no error, no toast, nothing for a driver to dismiss. A desktop keeps its own screen too - this is
// a phone behaviour, keyed on a coarse pointer.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const cdp = await c.newCDPSession(p);
  const tapAt = async (x, y) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(700);
  };
  const tapCarBtn = async () => {
    await p.evaluate(() => document.getElementById('carBtn287').scrollIntoView({ block: 'center' }));
    await p.waitForTimeout(200);
    const b = await p.locator('#carBtn287').boundingBox();
    await tapAt(b.x + b.width / 2, b.y + b.height / 2);
  };
  const carOn = () => p.evaluate(() => !!document.getElementById('vpCar287'));
  const inFs = () => p.evaluate(() => !!(document.fullscreenElement || document.webkitFullscreenElement));

  await p.setViewportSize({ width: 390, height: 844 });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(400);
  assert.equal(await p.evaluate(() => matchMedia('(pointer: coarse)').matches), true, 'the test device reports a coarse pointer');

  // Watch what the page asks for: a real lock is refused in this browser, so record the call and let it refuse.
  const spy = await p.evaluate(() => {
    window.__lock7574 = [];
    try {
      Object.defineProperty(screen.orientation, 'lock', { configurable: true, value: function (v) { window.__lock7574.push(String(v)); return Promise.reject(new DOMException('no', 'NotSupportedError')); } });
      return true;
    } catch (e) { return false; }
  });
  assert.ok(spy, 'the test can watch the orientation lock call');

  await tapCarBtn();
  assert.equal(await carOn(), true, 'car mode opens from its own button');
  assert.equal(await inFs(), true, 'on a phone car mode takes the whole screen');
  const locks = await p.evaluate(() => window.__lock7574.slice());
  assert.deepEqual(locks, ['landscape'], `car mode asks for landscape once (${JSON.stringify(locks)})`);
  // The refused lock must not surface anything.
  const said = await p.evaluate(() => (document.getElementById('vpToast') && document.getElementById('vpToast').textContent || '').trim());
  assert.equal(said, '', `a refused orientation lock says nothing (${JSON.stringify(said)})`);
  const errs = await p.evaluate(() => (window.__vpErrs || []).slice());
  assert.deepEqual(errs, [], `and raises no page error (${JSON.stringify(errs)})`);

  // Leaving car mode gives the screen back.
  await p.evaluate(() => document.querySelector('#vpCar287 .car-exit').click());
  await p.waitForTimeout(700);
  assert.equal(await carOn(), false, 'the exit chip closes car mode');
  assert.equal(await inFs(), false, 'and car mode gives the whole screen back');

  // A browser with no page fullscreen at all: car mode still opens and still works.
  await p.evaluate(() => {
    const el = document.documentElement;
    Object.defineProperty(el, 'requestFullscreen', { configurable: true, value: undefined });
    Object.defineProperty(el, 'webkitRequestFullscreen', { configurable: true, value: undefined });
  });
  await tapCarBtn();
  assert.equal(await carOn(), true, 'car mode opens on a browser with no fullscreen API');
  assert.equal(await inFs(), false, 'and stays in the page, quietly');
  const errs2 = await p.evaluate(() => (window.__vpErrs || []).slice());
  assert.deepEqual(errs2, [], `with no error raised (${JSON.stringify(errs2)})`);
  await p.evaluate(() => document.querySelector('#vpCar287 .car-exit').click());
  await p.waitForTimeout(500);

  // A desktop keeps its own screen: a fine pointer is not this behaviour.
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(400);
  assert.equal(await p.evaluate(() => matchMedia('(pointer: coarse)').matches), false, 'the desktop reports a fine pointer');
  await p.evaluate(() => document.getElementById('carBtn287').click());
  await p.waitForTimeout(700);
  assert.equal(await carOn(), true, 'car mode still opens on a desktop');
  assert.equal(await inFs(), false, 'and a desktop is left in the page');
  console.log('PASS car mode takes the whole screen and asks for landscape on a phone, and stays quiet where it cannot');
});
