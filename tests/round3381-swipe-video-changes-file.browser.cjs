// Round 3381: a horizontal swipe on the video surface changes file, like a photo viewer.
// Left goes to the next picked file, right to the previous one. The swipe goes through the
// same two buttons the app already has, so the ends behave exactly as they do for a tap.
// The swipes here are real touches driven through CDP, not synthetic event dispatches.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c }) => {
  const cdp = await c.newCDPSession(p);
  const fixture = require('./round799-sqrt-fixture.cjs');
  const files = ['one', 'two', 'three'].map(k => { const f = fixture('stereo'); f.name = 'swipe-' + k + '.wav'; return f; });
  // A real thumb crosses the video in a few hundred milliseconds; the moves here are dispatched
  // back to back because every CDP round trip costs tens of milliseconds and a slow synthetic
  // path would be a different gesture (a deliberate drag, not a flick).
  const swipe = async (fromX, toX, y) => {
    const steps = 5;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: fromX, y }] });
    for (let i = 1; i <= steps; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: Math.round(fromX + (toX - fromX) * i / steps), y }] });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(700);
  };
  const current = () => p.evaluate(() => document.getElementById('lpVideo').dataset.fileName276 || '');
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
  const fresh = async () => {
    const box = await videoBox();
    const on = await p.evaluate(b => { const e = document.elementFromPoint(b.cx + 70, b.y); return e ? (e.id || e.className || e.tagName) : null; }, box);
    assert.equal(on, 'lpVideo', 'the swipe starts on the video (' + JSON.stringify(box) + ')');
    return box;
  };
  let box = await fresh();
  assert.ok(box.b > 0 && box.t < 844, 'the video is on screen (' + JSON.stringify(box) + ')');
  await swipe(box.cx + 70, box.cx - 70, box.y);
  assert.equal(await current(), 'swipe-two.wav', 'a left swipe on the video opens the next file');
  box = await fresh();
  await swipe(box.cx + 70, box.cx - 70, box.y);
  assert.equal(await current(), 'swipe-three.wav', 'a second left swipe opens the third file');
  box = await fresh();
  await swipe(box.cx - 70, box.cx + 70, box.y);
  assert.equal(await current(), 'swipe-two.wav', 'a right swipe goes back to the previous file');
  console.log('PASS a real left swipe on the video opens the next picked file and a right swipe goes back');
});
