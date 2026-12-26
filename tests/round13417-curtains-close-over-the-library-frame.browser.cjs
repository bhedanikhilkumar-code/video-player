// GUARD-BUDGET: 170 s - measured 48 s alone on 2026-12-23; waits for a library load and the curtains to finish moving. Raised to 170 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// Press Curtains on the full-size library player and check the panels, not the preference or the closed class.
const assert = require('node:assert/strict');
const fake = require('./fake-player-iframe.cjs');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 1280, height: 2600 });
  await fake.install(p);
  await p.evaluate(() => {
    const box = document.querySelector('#url, #linkInput, input[type="url"]');
    box.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    box.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.locator('#loadBtn').first().click();
  const player = '#playerDock';
  const press = async () => {
    const chip = p.locator('#curtainsBtn');
    await chip.scrollIntoViewIfNeeded();
    const b = await chip.boundingBox();
    assert.ok(b, 'the Curtains chip is not visible');
    const x = b.x + b.width / 2, y = b.y + b.height / 2;
    assert.ok(await p.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('#curtainsBtn'), { x, y }),
      'the Curtains chip is covered or outside the viewport');
    await p.mouse.click(x, y);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForFunction((selector) => !document.querySelector(selector).classList.contains('is-mini'), player);
  };
  const state = () => p.evaluate(() => {
    const frame = document.querySelector('#frameBox');
    const r = frame.getBoundingClientRect();
    const panels = ['left', 'right'].map((side) => {
      const panel = frame.querySelector('.vp-curt.' + side);
      if (!panel) return null;
      const a = panel.getBoundingClientRect(), css = getComputedStyle(panel);
      const off = css.display === 'none' || css.visibility === 'hidden' || Number(css.opacity) === 0;
      const overlap = (start, end, min, max) => Math.max(0, Math.min(max, end) - Math.max(min, start));
      return { off, x: off ? 0 : overlap(a.left, a.right, r.left, r.right) / r.width,
        y: off ? 0 : overlap(a.top, a.bottom, r.top, r.bottom) / r.height };
    });
    return { width: r.width, panels, pressed: document.querySelector('#curtainsBtn').getAttribute('aria-pressed') };
  });
  await p.waitForFunction(() => document.documentElement.classList.contains('vp-playing'));
  const f = fake.playerFrame(p);
  assert.ok(f, 'the library player did not load');
  const initial = await state();
  assert.ok(initial.panels.every((panel) => panel?.off), 'the panels do not start hidden');
  assert.equal(initial.pressed, 'false', 'the Curtains chip does not start off');

  await press();
  const open = await state();
  assert.equal(open.pressed, 'true', 'the Curtains chip did not turn on');
  assert.ok(open.width > 0 && open.panels.every((panel) => panel?.x === 0),
    'the panels obscure the library video while it is playing');

  // Reach the last second while still playing, then deliver the actual end state.
  await f.evaluate(() => window.__fakeAt(59.5));
  await p.waitForFunction(() => Number(document.querySelector('#seek').value) >= 59.5);
  await f.evaluate(() => window.__fakeFinish());
  await p.waitForFunction(() => !document.documentElement.classList.contains('vp-playing'));
  const covers = (s) => s.panels.every((panel) => panel && !panel.off && panel.x >= 0.49 && panel.y >= 0.95);
  const deadline = Date.now() + 6000; // The app gives the transform 1.1 s.
  let ended = await state();
  while (!covers(ended) && Date.now() < deadline) {
    await p.waitForTimeout(100);
    ended = await state();
  }
  assert.ok(covers(ended), 'the enabled curtains did not cover both halves of the library frame after the video ended: ' + JSON.stringify(ended));

  await press();
  const off = await state();
  assert.equal(off.pressed, 'false', 'the Curtains chip did not turn off');
  assert.ok(off.panels.every((panel) => panel?.off), 'the panels remain visible after Curtains was turned off');
  console.log('the enabled Curtains leave the library video open while playing and cover both halves when it ends');
});
