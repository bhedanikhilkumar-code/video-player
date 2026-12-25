// Round 3381: a horizontal swipe on the video surface changes file, like a photo viewer.
// Left goes to the next picked file, right to the previous one. The swipe goes through the
// same two buttons the app already has, so the ends behave exactly as they do for a tap.
// The swipes here are real touches driven through CDP, not synthetic event dispatches.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c }) => {
  const cdp = await c.newCDPSession(p);
  const fixture = require('./round799-sqrt-fixture.cjs');
  const files = ['one', 'two', 'three'].map(k => { const f = fixture('stereo'); f.name = 'swipe-' + k + '.wav'; return f; });
  // Each CDP move waits for an input acknowledgement. Keep two samples on the
  // path so the emulated flick stays under the real gesture duration limit under load.
  const swipe = async (fromX, toX, y) => {
    const steps = 2;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: fromX, y }] });
    for (let i = 1; i <= steps; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: Math.round(fromX + (toX - fromX) * i / steps), y }] });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const current = () => p.evaluate(() => document.getElementById('lpVideo').dataset.fileName276 || '');
  const expectFile = async name => {
    await p.waitForFunction(name => lpVideo.dataset.fileName276 === name && lpVideo.readyState >= 2, name, {timeout:2500});
    await p.evaluate(() => lpVideo.pause());
  };
  const videoBox = () => p.evaluate(() => {
    const r = document.getElementById('lpVideo').getBoundingClientRect();
    return { l: r.left, r: r.right, t: r.top, b: r.bottom, cx: r.left + r.width / 2, y: r.top + r.height * 0.4 };
  });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.locator('#lpFile').setInputFiles(files);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
  await p.evaluate(() => { const o = document.getElementById('lp360'); if (o) o.remove(); document.getElementById('lpVideo').scrollIntoView({ block: 'center', behavior: 'instant' }); });
  await p.waitForTimeout(500);
  assert.equal(await current(), 'swipe-one.wav', 'the first picked file is the one open');
  // The page below the video grows and shrinks as the file line and the picked list redraw, so
  // the box is re-measured before every swipe and the start point is checked to be on the video.
  const fresh = async (offset) => {
    const box = await videoBox();
    const on = await p.evaluate(({box, offset}) => document.elementFromPoint(box.cx + offset, box.y)?.id, {box, offset});
    assert.equal(on, 'lpVideo', 'the swipe starts on the video (' + JSON.stringify(box) + ')');
    return box;
  };
  let box = await fresh(70);
  assert.ok(box.b > 0 && box.t < 844, 'the video is on screen (' + JSON.stringify(box) + ')');
  await swipe(box.cx + 70, box.cx - 70, box.y);
  await expectFile('swipe-two.wav');
  box = await fresh(70);
  await swipe(box.cx + 70, box.cx - 70, box.y);
  await expectFile('swipe-three.wav');
  box = await fresh(-70);
  await swipe(box.cx - 70, box.cx + 70, box.y);
  await expectFile('swipe-two.wav');
  console.log('PASS a real left swipe on the video opens the next picked file and a right swipe goes back');
});
