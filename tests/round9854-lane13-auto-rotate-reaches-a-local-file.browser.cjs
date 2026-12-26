// Run with: node tests/round9854-lane13-auto-rotate-reaches-a-local-file.browser.cjs
//
// Round 9854 (lane 13): "Auto-rotate" reaches a local file's full screen, not only the link chip's.
//
// The chip promises that entering full screen turns the video landscape, and its rule hung off the link's own Full
// screen chip. Measured before this round on a phone-shaped page (pointer coarse, orientation lock available): the
// link's chip called screen.orientation.lock("landscape") once, and a local file entering full screen by its own chip
// or by the F key called it zero times - the screen stayed portrait with the promise on.
//
// The page cannot really rotate in a test, so what is measured is the app's own call: a recording stub stands in for
// screen.orientation, which is the half the app owns.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.addInitScript(() => {
    window.__locks = [];
    const mm = window.matchMedia.bind(window);
    window.matchMedia = (q) => (q === '(pointer: coarse)'
      ? { matches: true, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }
      : mm(q));
    try {
      Object.defineProperty(screen, 'orientation', {
        configurable: true,
        value: { lock: function (o) { window.__locks.push(o); return Promise.resolve(); }, unlock: function () {} },
      });
    } catch (e) {}
  });
  await boot();
  const locks = () => p.evaluate(() => window.__locks.slice());
  assert.equal(await p.evaluate(() => matchMedia('(pointer: coarse)').matches), true, 'the page sees a touch screen');

  await p.locator('#lpFile').setInputFiles(require('./round548-video-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.evaluate(() => lpVideo.play().catch(() => {}));
  await p.waitForTimeout(1200);

  // the local file's own Full screen chip
  await p.evaluate(() => document.getElementById('lpFullBtn').click());
  await p.waitForTimeout(1300);
  assert.equal(await p.evaluate(() => document.fullscreenElement && document.fullscreenElement.id), 'lpFullWrap', 'the file is in full screen');
  assert.deepEqual(await locks(), ['landscape'],
    'a local file entering full screen asks for the landscape it promises (' + JSON.stringify(await locks()) + ')');

  // leaving frees the orientation, and the F key takes the same route
  await p.evaluate(() => document.exitFullscreen());
  await p.waitForTimeout(700);
  await p.keyboard.press('f');
  await p.waitForTimeout(1300);
  assert.equal(await p.evaluate(() => document.fullscreenElement && document.fullscreenElement.id), 'lpFullWrap', 'the F key put the file in full screen');
  assert.deepEqual(await locks(), ['landscape', 'landscape'],
    'and the F key asks for it too, because the rule is on the full-screen change rather than on one chip');

  assert.deepEqual(errors, []);
  console.log('PASS Auto-rotate reaches a local file: the file\'s own chip and the F key both ask for landscape once in ' +
    'full screen, on a page that sees a touch screen.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
