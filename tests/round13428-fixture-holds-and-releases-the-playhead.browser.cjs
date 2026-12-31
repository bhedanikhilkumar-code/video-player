// GUARD-BUDGET: 85 s - measured 24 s alone on 2026-12-23; waits through more than six clock deliveries and then releases the playhead. Raised to 85 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
const assert = require('node:assert/strict');
const fake = require('./fake-player-iframe.cjs');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 1280, height: 2600 });
  await fake.install(p);
  await p.locator('#linkInput').fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.locator('#loadBtn').first().click();
  await p.waitForFunction(() => document.documentElement.classList.contains('vp-playing') && Number(document.querySelector('#seek').value) >= 1);
  const frame = fake.playerFrame(p);
  assert.ok(frame, 'the fixture must be loaded');
  const time = () => p.locator('#seek').evaluate((seek) => Number(seek.value));
  const hold = (t) => frame.evaluate((n) => window.__fakeHold(n), t);
  const shown = (t) => p.waitForFunction((n) => Number(document.querySelector('#seek').value) === n, t);
  const pins = async (t, label, points = 3) => {
    const got = [];
    for (let i = 0; i < points; i++) { await p.waitForTimeout(650); got.push(await time()); }
    assert.deepEqual(got, Array(points).fill(t), `${label}: the app playhead must not drift from ${t} while held`);
  };

  await hold(30);
  await shown(30);
  await pins(30, 'normal ticking');
  await hold(40);
  await shown(40);
  await frame.evaluate(() => window.__fakeFast(true));
  await pins(40, 'reset for the next trial with accelerated ticking');
  await frame.evaluate(() => window.__fakeFast(false));

  const pad = p.locator('#gesturePad');
  await pad.scrollIntoViewIfNeeded();
  const box = await pad.boundingBox();
  assert.ok(box, 'the gesture pad is not visible');
  const x = box.x + box.width * 0.2, y = box.y + box.height / 2;
  assert.ok(await p.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('#gesturePad'), { x, y }), 'the pad is covered or outside the viewport');
  await fake.clear(p);
  await p.mouse.dblclick(x, y, { delay: 65 });
  const seek = await fake.waitForCommand(p, 'seekTo', 3000);
  assert.equal(seek?.args[0], 30, 'the left double-tap must seek ten seconds from the second trial, not the first');
  await shown(30);
  await pins(30, 'the seek command updates the held position', 1);

  await frame.evaluate(() => window.__fakeRelease());
  await p.waitForFunction(() => Number(document.querySelector('#seek').value) >= 30.75);
  assert.equal(await p.locator('html').evaluate((el) => el.classList.contains('vp-playing')), true, 'holding the clock must not pause playback');
  console.log('the fixture holds two chosen playheads, honours the pad seek, then resumes ticking');
});
