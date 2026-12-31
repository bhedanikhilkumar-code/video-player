// Guard: a second press on a collection's Remove chip without moving the pointer takes nothing, and a press after the
// pointer moves takes the next collection.
// Run with: node tests/round14440-a-second-press-on-a-collection-takes-nothing.browser.cjs
// GUARD-BUDGET 150
//
// Measured on 15b935b9: three collections, the first row's Remove pressed twice 70 ms apart with no pointer movement, and
// the card went from three rows to one - the repaint put the next row's chip under the finger. The arm the history row
// already uses covers this chip: 900 ms after a removal that landed, released by any pointer movement.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const origin = await p.evaluate(() => location.origin);
  const seed = async (tag) => {
    await p.goto(origin + '/?cb=' + tag, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(1200);
    await p.evaluate(() => {
      localStorage.setItem('vp-media-collections349.v1', JSON.stringify([
        { id: 'c1', name: 'Mix one', items: [{ url: 'https://example.com/a.mp4', name: 'A' }] },
        { id: 'c2', name: 'Mix two', items: [{ url: 'https://example.com/b.mp4', name: 'B' }] },
        { id: 'c3', name: 'Mix three', items: [{ url: 'https://example.com/c.mp4', name: 'C' }] }]));
    });
    await p.goto(origin + '/?cb=' + tag + 'b', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(1600);
    await p.evaluate(() => { const b = document.getElementById('mediaCollections349'); if (b) b.open = true; });
  };
  const read = () => p.evaluate(() => {
    let store = null;
    try { store = (JSON.parse(localStorage.getItem('vp-media-collections349.v1') || '[]') || []).map((x) => x.name); } catch (e) { store = 'unreadable'; }
    return {
      rows: [...document.querySelectorAll('#mediaCollections349 button')].map((b) => (b.getAttribute('aria-label') || '')).filter((a) => /^remove:/i.test(a)).map((a) => a.replace(/^remove:\s*/i, '')),
      store,
    };
  });
  const pressTwice = async (gapMs) => {
    for (let k = 0; k < 2; k++) {
      await p.evaluate(() => {
        const b = [...document.querySelectorAll('#mediaCollections349 button')].find((x) => /^remove/i.test((x.getAttribute('aria-label') || '').trim()));
        if (b) b.click();
      });
      if (k === 0) await p.waitForTimeout(gapMs);
    }
    await p.waitForTimeout(1400);
    return read();
  };

  // 1. 70 ms apart, no pointer movement: one collection goes, the other two survive on the card and in the store.
  await seed('coll-rapid-70');
  const before = await read();
  assert.equal(before.rows.length, 3, 'seeded: three collections on the card');
  const fast = await pressTwice(70);
  assert.ok(!fast.store.includes('Mix one') && !fast.rows.includes('Mix one'), 'the aimed collection is the one that went - ' + JSON.stringify(fast.store));
  assert.ok(fast.store.includes('Mix two') && fast.rows.includes('Mix two'), 'a second press 70 ms later takes nothing: the neighbour survives - ' + JSON.stringify(fast.store));
  assert.ok(fast.store.includes('Mix three') && fast.rows.includes('Mix three'), 'and the third survives too - ' + JSON.stringify(fast.store));

  // 2. 400 ms apart, still without moving: same answer.
  await seed('coll-rapid-400');
  const slow = await pressTwice(400);
  assert.ok(!slow.store.includes('Mix one'), 'the aimed collection went at 400 ms - ' + JSON.stringify(slow.store));
  assert.ok(slow.store.includes('Mix two') && slow.rows.includes('Mix two'), 'a second press 400 ms later takes nothing - ' + JSON.stringify(slow.store));

  // 3. The accept case: move the pointer, press again, and the next collection goes - only that one.
  await seed('coll-rapid-move');
  const first = p.locator('#mediaCollections349 button[aria-label^="Remove: Mix one"]').first();
  await first.click({ timeout: 5000 });
  await p.waitForTimeout(400);
  await p.mouse.move(30, 30);
  await p.waitForTimeout(120);
  const next = p.locator('#mediaCollections349 button[aria-label^="Remove:"]').first();
  await next.click({ timeout: 5000 });
  await p.waitForTimeout(1400);
  const moved = await read();
  assert.ok(!moved.store.includes('Mix one'), 'the first removal landed - ' + JSON.stringify(moved.store));
  assert.ok(!moved.store.includes('Mix two'), 'after the pointer moved, the next press takes the next collection - ' + JSON.stringify(moved.store));
  assert.ok(moved.store.includes('Mix three'), 'and only that one - ' + JSON.stringify(moved.store));

  console.log('ok - a repeat press on a collection without moving the pointer takes nothing, and one after moving takes the next');
});
