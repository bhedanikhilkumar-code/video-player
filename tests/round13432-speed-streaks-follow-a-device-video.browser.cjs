// GUARD-BUDGET: 60 s - measured 16 s alone on 2026-12-23; waits for a real device video and the rendered sweep. Raised to 60 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
const assert = require('node:assert/strict');
const clip = require('./round548-video-fixture.cjs');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 1280, height: 2600 });
  await p.locator('#lpFile').setInputFiles(clip());
  await p.waitForFunction(() => window.lpVideo?.readyState >= 2 && lpVideo.videoWidth > 0);
  const press = async (button) => {
    await button.scrollIntoViewIfNeeded();
    const b = await button.boundingBox();
    assert.ok(b, 'the chosen visible button could not be measured');
    const x = b.x + b.width / 2, y = b.y + b.height / 2;
    assert.ok(await button.evaluate((el, { x, y }) => el.contains(document.elementFromPoint(x, y)), { x, y }), 'the chosen button is covered');
    await p.mouse.click(x, y);
  };
  await p.evaluate(() => document.getElementById('frameBox').scrollIntoView({ block: 'center' }));
  await p.keyboard.press('Space');
  await p.waitForFunction(() => !lpVideo.paused && !lpVideo.ended);
  await press(p.locator('#lpSpeeds').getByRole('button', { name: '1.5x', exact: true }));
  await p.waitForFunction(() => lpVideo.playbackRate === 1.5);
  const chip = p.locator('#streaksBtn');
  assert.equal(await chip.getAttribute('aria-pressed'), 'false', 'Speed streaks do not start off');
  await press(chip);
  assert.equal(await chip.getAttribute('aria-pressed'), 'true', 'the real Speed streaks chip did not turn on');
  await p.waitForTimeout(1750); // The preview is not the effect on a playing device video.
  const measure = () => p.evaluate(() => {
    const overlay = document.querySelector('.vp-streaks');
    const video = document.getElementById('lpVideo');
    const o = overlay.getBoundingClientRect(), v = video.getBoundingClientRect();
    const css = getComputedStyle(overlay);
    const calc = (start, end, lo, hi) => Math.max(0, Math.min(end, hi) - Math.max(start, lo));
    const overlap = (v.width && v.height) ? calc(o.left, o.right, v.left, v.right) * calc(o.top, o.bottom, v.top, v.bottom) / (v.width * v.height) : 0;
    const inView = v.top < innerHeight && v.bottom > 0 && v.left < innerWidth && v.right > 0;
    const bar = document.querySelector('#lpViewWrap .lpMiniBar447')?.getBoundingClientRect();
    return { transportOverlap: bar ? calc(o.top, o.bottom, bar.top, bar.bottom) : 0, rate: video.playbackRate, at: video.currentTime, ended: video.ended, playing: !video.paused && !video.ended, overlap, inView, opacity: Number(css.opacity),
      displayed: css.display !== 'none', running: css.animationPlayState === 'running', position: css.backgroundPosition, period: parseFloat(css.animationDuration) };
  });
  const s = await measure();
  assert.equal(s.rate, 1.5, 'the device clip is not really playing at 1.5x');
  assert.ok(s.playing && s.inView, 'the device video must still be playing and in view');
  assert.ok(s.overlap >= 0.9 && s.opacity >= 0.95 && s.displayed && s.running,
    'Speed streaks is on and the 1.5x device video is playing, but there is no painted sweep over it: ' + JSON.stringify(s));
  assert.ok(s.transportOverlap <= 1, 'the sweep covers the device mini transport');
  await p.waitForTimeout(175);
  assert.notEqual((await measure()).position, s.position, 'the streaks over the device file are not moving');
  assert.equal(s.period, 1.6, 'the device sweep must use the real 1.5x rate');
  await press(chip);
  assert.equal(await chip.getAttribute('aria-pressed'), 'false', 'the real Speed streaks chip did not turn off');
  await p.waitForFunction(() => {
    const css = getComputedStyle(document.querySelector('.vp-streaks'));
    return css.animationPlayState !== 'running' && Number(css.opacity) <= 0.05;
  });
  console.log('a device video at 1.5x has a moving sweep over its own frame, and switching it off clears it');
});
