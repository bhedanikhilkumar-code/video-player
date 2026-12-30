// Round 7553: car mode's own background takes swipes - previous/next video across, volume up/down vertically.
// A car screen is glanced at, not aimed at, so the big buttons stay but the whole background is a gesture
// surface too. A gesture that starts on a button, the volume slider or the exit chip keeps its own behaviour.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const cdp = await c.newCDPSession(p);
  const swipe = async (x, y, dx, dy) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let i = 1; i <= 6; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx * i / 6, y: y + dy * i / 6 }] }); await p.waitForTimeout(20); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(450);
  };
  const state = () => p.evaluate(() => {
    const ov = document.getElementById('vpCar287');
    const hint = ov.querySelector('.car-hint');
    const vol = ov.querySelector('.car-vol');
    return { prev: window.__c553prev || 0, next: window.__c553next || 0, play: window.__c553play || 0,
      vol: Number(vol.value), hint: hint ? hint.textContent : '', vw: innerWidth, vh: innerHeight };
  });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(500);
  await p.evaluate(() => document.getElementById('carBtn287').click());
  await p.waitForTimeout(700);
  await p.evaluate(() => {
    const ov = document.getElementById('vpCar287');
    window.__c553prev = 0; window.__c553next = 0; window.__c553play = 0;
    ov.querySelector('.car-prev').addEventListener('click', () => { window.__c553prev++; }, true);
    ov.querySelector('.car-next').addEventListener('click', () => { window.__c553next++; }, true);
    ov.querySelector('.car-play').addEventListener('click', () => { window.__c553play++; }, true);
    // No queue is loaded in this harness, so the real paint loop keeps previous/next disabled; pin them
    // enabled so a click from the gesture is observable. The gesture's job is to take the same path as the
    // button, and this isolates exactly that.
    ['.car-prev', '.car-next'].forEach((sel) => { const b = ov.querySelector(sel); Object.defineProperty(b, 'disabled', { configurable: true, get: () => false, set: () => {} }); });
    const vol = ov.querySelector('.car-vol'); vol.value = '50'; vol.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.waitForTimeout(300);
  const base = await state();
  assert.equal(base.vol, 50, 'the volume starts at 50 for the test');

  // A point on the overlay's own background: below the controls, above the bottom edge.
  const bg = await p.evaluate(() => {
    const ov = document.getElementById('vpCar287');
    for (let y = innerHeight - 24; y > 8; y -= 8) {
      for (const x of [innerWidth / 2, innerWidth / 4, innerWidth * 0.75]) {
        const el = document.elementFromPoint(x, y);
        if (el && (el === ov || el.classList.contains('car-content432'))) return { x: Math.round(x), y: Math.round(y), on: el === ov ? 'overlay' : 'content' };
      }
    }
    return null;
  });
  assert.ok(bg, 'the overlay has a background area of its own to swipe on');

  await swipe(bg.x, bg.y, -120, 0);
  const afterNext = await state();
  assert.equal(afterNext.next, base.next + 1, `a swipe left goes to the next video (${base.next} -> ${afterNext.next})`);
  assert.equal(afterNext.prev, base.prev, 'and does not also go back');
  assert.equal(afterNext.hint, 'Next video', `the hint line says what happened (${afterNext.hint})`);

  await swipe(bg.x, bg.y, 120, 0);
  const afterPrev = await state();
  assert.equal(afterPrev.prev, base.prev + 1, `a swipe right goes back a video (${base.prev} -> ${afterPrev.prev})`);
  assert.equal(afterPrev.hint, 'Previous video', `the hint line says so (${afterPrev.hint})`);

  await swipe(bg.x, bg.y, 0, -110);
  const afterUp = await state();
  assert.equal(afterUp.vol, 55, `a swipe up raises the volume by 5 (50 -> ${afterUp.vol})`);
  assert.equal(afterUp.hint, 'Volume 55%', `the hint line reads the volume (${afterUp.hint})`);
  await swipe(bg.x, bg.y, 0, 110);
  const afterDown = await state();
  assert.equal(afterDown.vol, 50, `a swipe down lowers it again (55 -> ${afterDown.vol})`);

  // A tap on the background is not a swipe.
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: bg.x, y: bg.y }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await p.waitForTimeout(400);
  const afterTap = await state();
  assert.equal(afterTap.next, afterDown.next, 'a plain tap on the background changes no track');
  assert.equal(afterTap.vol, afterDown.vol, 'and not the volume');

  // A gesture that starts on a button is that button's, never a swipe: it must not skip a track.
  const play = await p.locator('#vpCar287 .car-play').boundingBox();
  await swipe(play.x + play.width / 2, play.y + play.height / 2, -120, 0);
  const afterPlaySwipe = await state();
  assert.equal(afterPlaySwipe.next, afterDown.next, 'a swipe starting on the play button never skips a video');
  assert.equal(afterPlaySwipe.vol, afterDown.vol, 'and never moves the volume');
  // A tap on that button is still that button.
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: play.x + play.width / 2, y: play.y + play.height / 2 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await p.waitForTimeout(450);
  const afterPlay = await state();
  assert.equal(afterPlay.play, base.play + 1, `a tap on the play button still plays or pauses (${base.play} -> ${afterPlay.play})`);

  // A swipe that starts on the volume slider stays the slider's own drag.
  const volBox = await p.locator('#vpCar287 .car-vol').boundingBox();
  const volBefore = await state();
  await swipe(volBox.x + volBox.width / 2, volBox.y + volBox.height / 2, -60, 0);
  const afterSlider = await state();
  assert.equal(afterSlider.next, volBefore.next, 'a drag on the volume slider never skips a video');
  assert.notEqual(afterSlider.vol, volBefore.vol, `the slider itself still moves (${volBefore.vol} -> ${afterSlider.vol})`);
  console.log('PASS car mode takes previous/next and volume swipes on its background, and leaves its controls alone');
});
