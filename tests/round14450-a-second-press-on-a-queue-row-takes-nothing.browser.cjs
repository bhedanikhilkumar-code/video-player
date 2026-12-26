// Guard: a second press on a queue row's Remove without moving the pointer takes nothing, and a press after the pointer
// moves takes the next row. Three queued videos.
// Run with: node tests/round14450-a-second-press-on-a-queue-row-takes-nothing.browser.cjs
// GUARD-BUDGET 150
//
// Measured on af6b6744: three queued videos, the first row's Remove pressed twice 70 ms apart with no pointer movement, and
// the queue went from three rows to one - the repaint put the next row's chip under the finger. The arm now lives in
// fillList, so every list it builds (queue, favourites, Watch later, Recently watched, search) takes it, and it is taken
// only when the row really left.
const assert = require('node:assert/strict');
const A = 'dQw4w9WgXcQ', B = '9bZkp7q19f0', C = 'kJQP7kiw5Fk';
require('./round538-harness.cjs')(async ({ p }) => {
  const origin = await p.evaluate(() => location.origin);
  const seed = async (tag) => {
    await p.goto(origin + '/?cb=' + tag, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(1200);
    await p.evaluate(({ a, b, c }) => {
      const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
      lib.queue = [{ id: a, title: 'One', t: 0 }, { id: b, title: 'Two', t: 0 }, { id: c, title: 'Three', t: 0 }];
      lib.hist = lib.hist || []; lib.favs = lib.favs || []; lib.later = lib.later || [];
      localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    }, { a: A, b: B, c: C });
    await p.goto(origin + '/?cb=' + tag + 'b', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(1600);
  };
  const read = () => p.evaluate(() => {
    let q = null;
    try { q = (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map((x) => x.id); } catch (e) { q = 'unreadable'; }
    return { rows: [...document.querySelectorAll('#queueList li.lib-item')].map((li) => li.getAttribute('data-vid')), queue: q };
  });
  const pressTwice = async (gapMs) => {
    for (let k = 0; k < 2; k++) {
      await p.evaluate(() => {
        const li = document.querySelector('#queueList li.lib-item');
        const b = li && [...li.querySelectorAll('button')].find((x) => /^remove:/i.test((x.getAttribute('aria-label') || '').trim()));
        if (b) b.click();
      });
      if (k === 0) await p.waitForTimeout(gapMs);
    }
    await p.waitForTimeout(1400);
    return read();
  };

  // 1. 70 ms apart, no pointer movement: one row goes, the other two survive.
  await seed('q-rapid-70');
  const before = await read();
  assert.equal(before.rows.length, 3, 'seeded: three rows in the queue');
  const fast = await pressTwice(70);
  assert.ok(!fast.queue.includes(A) && !fast.rows.includes(A), 'the aimed row is the one that went - ' + JSON.stringify(fast.queue));
  assert.ok(fast.queue.includes(B) && fast.rows.includes(B), 'a second press 70 ms later takes nothing: the neighbour survives - ' + JSON.stringify(fast.queue));
  assert.ok(fast.queue.includes(C) && fast.rows.includes(C), 'and the third row survives too - ' + JSON.stringify(fast.queue));

  // 2. 400 ms apart, still without moving: same answer.
  await seed('q-rapid-400');
  const slow = await pressTwice(400);
  assert.ok(!slow.queue.includes(A), 'the aimed row went at 400 ms - ' + JSON.stringify(slow.queue));
  assert.ok(slow.queue.includes(B) && slow.rows.includes(B), 'a second press 400 ms later takes nothing - ' + JSON.stringify(slow.queue));

  // 3. The accept case: move the pointer, press again, and the next row goes - only that one.
  await seed('q-rapid-move');
  const first = p.locator('#queueList li.lib-item button[aria-label^="Remove:"]').first();
  await first.click({ timeout: 5000 });
  await p.waitForTimeout(400);
  await p.mouse.move(30, 30);
  await p.waitForTimeout(120);
  const next = p.locator('#queueList li.lib-item button[aria-label^="Remove:"]').first();
  await next.click({ timeout: 5000 });
  await p.waitForTimeout(1400);
  const moved = await read();
  assert.ok(!moved.queue.includes(A), 'the first removal landed - ' + JSON.stringify(moved.queue));
  assert.ok(!moved.queue.includes(B), 'after the pointer moved, the next press takes the next row - ' + JSON.stringify(moved.queue));
  assert.ok(moved.queue.includes(C), 'and only that one - ' + JSON.stringify(moved.queue));

  console.log('ok - a repeat press on a queue row without moving the pointer takes nothing, and one after moving takes the next');
});
