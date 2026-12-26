// Guard: a second press on a Remove chip without moving the pointer takes nothing, and a press after moving the pointer
// takes the next row.
// Run with: node tests/round14416-a-second-press-takes-nothing.browser.cjs
// GUARD-BUDGET 150
//
// Measured on 1a8908eb: three rows in Recently watched, the first row's Remove pressed twice 60 ms apart, and the list went
// from three rows to one - the repaint put the next row's chip under the finger and the second press took a video nobody
// aimed at. The fix arms the chip for 900 ms after a removal that landed and releases it when the pointer moves, so a
// repeat without leaving the spot does nothing while a deliberate second removal still works.
const assert = require('node:assert/strict');
const A = 'dQw4w9WgXcQ', B = '9bZkp7q19f0', C = 'kJQP7kiw5Fk';
require('./round538-harness.cjs')(async ({ p }) => {
  const origin = await p.evaluate(() => location.origin);
  const seed = async (tag) => {
    await p.goto(origin + '/?cb=' + tag, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(1200);
    await p.evaluate(({ a, b, c }) => {
      const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
      lib.hist = [{ id: a, title: 'First video', ts: Date.now() - 7200000 },
                  { id: b, title: 'Second video', ts: Date.now() - 3600000 },
                  { id: c, title: 'Third video', ts: Date.now() - 600000 }];
      lib.favs = lib.favs || []; lib.queue = lib.queue || []; lib.later = lib.later || [];
      localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    }, { a: A, b: B, c: C });
    await p.goto(origin + '/?cb=' + tag + 'b', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(1600);
  };
  const read = () => p.evaluate(() => {
    let store = null;
    try { store = (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist || []).map((x) => x.id); } catch (e) { store = 'unreadable'; }
    return {
      rows: [...document.querySelectorAll('#histList li.lib-item')].map((li) => li.getAttribute('data-vid')),
      store,
    };
  });
  // Two presses on the same spot, no pointer movement between them: the first press is the aimed one.
  const pressTwice = async (gapMs) => {
    await p.evaluate(() => {
      const b = document.querySelector('#histList li.lib-item[data-vid="dQw4w9WgXcQ"] button.lib-act-remove');
      if (b) b.click();
    });
    await p.waitForTimeout(gapMs);
    await p.evaluate(() => {
      const b = document.querySelector('#histList li.lib-item button.lib-act-remove');
      if (b) b.click();
    });
    await p.waitForTimeout(1300);
    return read();
  };

  // 1. 60 ms apart: only the aimed row goes, the neighbour survives in the list and in the store.
  await seed('rapid-60');
  const before = await read();
  assert.equal(before.rows.length, 3, 'seeded: three rows in Recently watched');
  const fast = await pressTwice(60);
  assert.ok(!fast.rows.includes(A) && !fast.store.includes(A), 'the aimed row is the one that went - ' + JSON.stringify(fast.rows));
  assert.ok(fast.rows.includes(B) && fast.store.includes(B), 'a second press 60 ms later takes nothing: the neighbour survives on screen - ' + JSON.stringify(fast.rows));
  assert.ok(fast.rows.includes(C) && fast.store.includes(C), 'a second press 60 ms later takes nothing: the third row survives too - ' + JSON.stringify(fast.rows));

  // 2. 400 ms apart, still without moving: same answer, so it is not a debounce window that happens to be shorter.
  await seed('rapid-400');
  const slow = await pressTwice(400);
  assert.ok(!slow.rows.includes(A), 'the aimed row is the one that went at 400 ms - ' + JSON.stringify(slow.rows));
  assert.ok(slow.rows.includes(B) && slow.store.includes(B), 'a second press 400 ms later takes nothing - ' + JSON.stringify(slow.rows));

  // 3. The accept case: move the pointer away, then press the next row - it must go, or the fix would have made every
  // second removal impossible.
  await seed('rapid-move');
  const first = p.locator('#histList li.lib-item[data-vid="' + A + '"] button.lib-act-remove').first();
  await first.click({ timeout: 5000 });
  await p.waitForTimeout(500);
  await p.mouse.move(30, 30);
  await p.waitForTimeout(120);
  const next = p.locator('#histList li.lib-item button.lib-act-remove').first();
  await next.click({ timeout: 5000 });
  await p.waitForTimeout(1300);
  const moved = await read();
  assert.ok(!moved.rows.includes(A), 'the first removal landed - ' + JSON.stringify(moved.rows));
  assert.ok(!moved.rows.includes(B) && !moved.store.includes(B), 'after the pointer moved, the next press takes the next row - ' + JSON.stringify(moved.rows));
  assert.ok(moved.rows.includes(C), 'and it takes only that one - ' + JSON.stringify(moved.rows));

  console.log('ok - a repeat press without moving the pointer takes nothing, and one after moving takes the next row');
});
