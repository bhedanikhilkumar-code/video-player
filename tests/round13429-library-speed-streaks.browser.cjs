// GUARD-BUDGET: 105 s - measured 30 s alone on 2026-12-23; waits for rate replies and a visible sweep on the library player. Raised to 105 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
const assert = require('node:assert/strict');
const fake = require('./fake-player-iframe.cjs');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 1280, height: 2600 });
  await fake.install(p);
  await p.locator('#linkInput').fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.locator('#loadBtn').first().click();
  await p.waitForFunction(() => document.documentElement.classList.contains('vp-playing'));
  const frame = fake.playerFrame(p);
  assert.ok(frame, 'the library player did not load');
  const press = async (selector) => {
    const button = p.locator(selector);
    await button.scrollIntoViewIfNeeded();
    const b = await button.boundingBox();
    assert.ok(b, `${selector} is not visible`);
    const x = b.x + b.width / 2, y = b.y + b.height / 2;
    assert.ok(await p.evaluate(({ x, y, selector }) => !!document.elementFromPoint(x, y)?.closest(selector), { x, y, selector }), `${selector} is covered`);
    await p.mouse.click(x, y);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForFunction(() => !document.querySelector('#playerDock').classList.contains('is-mini'));
  };
  const chip = '#streaksBtn';
  const speed = async (n) => {
    await press(`#speedChips [data-value="${n}"]`);
    await frame.waitForFunction((v) => window.__fakeState.rate === v, n);
  };
  const measure = () => p.locator('.vp-streaks').evaluate((el) => {
    const css = getComputedStyle(el), r = el.getBoundingClientRect();
    const frame = el.closest('#frameBox');
    return { painted: !!frame && r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && css.display !== 'none',
      opacity: Number(css.opacity), running: css.animationPlayState === 'running', duration: parseFloat(css.animationDuration), position: css.backgroundPosition };
  });
  const settled = async (want, message) => {
    const end = Date.now() + 3500;
    let s;
    do {
      s = await measure();
      if (s.painted && (want ? s.running && s.opacity >= 0.95 : !s.running && s.opacity <= 0.05)) return s;
      await p.waitForTimeout(100);
    } while (Date.now() < end);
    assert.fail(`${message}: ${JSON.stringify(s)}`);
  };
  assert.equal(await p.locator(chip).getAttribute('aria-pressed'), 'false', 'Speed streaks must start off');
  await speed(1.5);
  await settled(false, 'faster playback paints streaks even though the chip is off');
  await press(chip);
  // Let the enable animation expire. A preview is not proof of the live sweep at the selected rate.
  await p.waitForTimeout(1750);
  const at15 = await settled(true, 'no rendered sweep with the chip on and the fixture playing at 1.5x');
  await p.waitForTimeout(190);
  const moved = await measure();
  assert.notEqual(moved.position, at15.position, 'the visible streaks do not move over the library frame');

  await speed(2);
  await p.waitForTimeout(800);
  const at2 = await settled(true, 'no rendered sweep at 2x');
  assert.ok(at2.duration < at15.duration, 'the sweep is not faster at 2x than it is at 1.5x');
  await press('#playBtn');
  await frame.waitForFunction(() => window.__fakeState.playerState === 2);
  await settled(false, 'the streaks keep moving over a paused video');
  await press('#playBtn');
  await frame.waitForFunction(() => window.__fakeState.playerState === 1);
  await settled(true, 'the streaks do not resume with faster playback');
  await speed(1);
  await settled(false, 'the streaks appear at normal speed');
  await speed(2);
  await settled(true, 'the streaks do not return when the playing video speeds up');
  await press(chip);
  await settled(false, 'the streaks remain after the chip is switched off');
  console.log('library speed streaks move when enabled at faster speed, sweep faster at 2x, and stop on pause, normal speed or switch-off');
});
