// Guard: removing a saved media collection takes it out of the store and the card, and a refused write keeps the row and
// says so in the card's own line.
// Run with: node tests/round14410-a-collection-remove-reads-the-store.browser.cjs
// GUARD-BUDGET 150
//
// The collections card is the one place in this family where the refusal sentence sits beside the row rather than in a
// toast, so it is worth holding separately. Room: the store loses the collection, the row goes, the count drops and the
// app says it was removed. Blocked store: the row and the count stay, no removal is claimed, and the card says the write
// was refused. The accept case is asserted too, so a fix that made every removal silent would fail here.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const origin = await p.evaluate(() => location.origin);
  const seed = async (tag) => {
    await p.goto(origin + '/?cb=' + tag, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(1200);
    await p.evaluate(() => {
      localStorage.setItem('vp-media-collections349.v1', JSON.stringify([{ id: 'c1', name: 'Mix one', items: [{ url: 'https://example.com/a.mp4', name: 'A' }] }]));
    });
    await p.goto(origin + '/?cb=' + tag + 'b', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(1600);
    await p.evaluate(() => {
      const box = document.getElementById('mediaCollections349');
      if (box) box.open = true;
      window.__toasts = [];
      new MutationObserver(() => {
        for (const e of document.querySelectorAll('.toast, #vpToast, [class*="toast"]')) {
          const line = (e.textContent || '').trim();
          if (line && window.__toasts[window.__toasts.length - 1] !== line) window.__toasts.push(line);
        }
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    });
  };
  const read = () => p.evaluate(() => {
    let store = null;
    try { store = (JSON.parse(localStorage.getItem('vp-media-collections349.v1') || '[]') || []).map((x) => x.name); } catch (e) { store = 'unreadable'; }
    const box = document.getElementById('mediaCollections349');
    const rows = box ? [...box.querySelectorAll('button')].map((b) => (b.getAttribute('aria-label') || b.textContent || '').trim()) : [];
    return {
      store,
      rows,
      summary: box ? (box.querySelector('summary') || {}).textContent : null,
      lines: box ? [...box.querySelectorAll('[role="status"], .hint')].map((e) => (e.textContent || '').trim()).filter(Boolean) : [],
      toasts: (window.__toasts || []).slice(-2),
    };
  });
  const hasRow = (r) => (r.rows || []).some((x) => /^remove:\s*mix one/i.test(x));
  const says = (r) => (r.toasts || []).concat(r.lines || []).join(' | ');
  const pressRemove = async () => {
    await p.evaluate(() => { window.__toasts = []; });
    const hit = await p.evaluate(() => {
      const b = [...document.querySelectorAll('#mediaCollections349 button')].find((x) => /^remove/i.test((x.getAttribute('aria-label') || x.textContent || '').trim()));
      if (!b) return false;
      b.click(); return true;
    });
    await p.waitForTimeout(1300);
    const r = await read(); r.clicked = hit; return r;
  };

  // 1. Room: the row and the store lose it, the count drops, and the app says it was removed.
  await seed('coll-guard-room');
  const before = await read();
  assert.ok(hasRow(before) && before.store.includes('Mix one'), 'seeded: the collection is on the card and in the store');
  const room = await pressRemove();
  assert.ok(room.clicked, 'the card carries its Remove chip');
  assert.ok(!hasRow(room), 'room: the row leaves the card - ' + JSON.stringify(room.rows));
  assert.ok(!room.store.includes('Mix one'), 'room: the store loses it - ' + JSON.stringify(room.store));
  assert.ok(/\(0\/8\)/.test(room.summary || ''), 'room: the count follows the store - ' + room.summary);
  assert.ok(/collection removed/i.test(says(room)), 'room: the app says the collection was removed - ' + says(room));

  // 2. Blocked store: the row and the count stay, nothing claims a removal, and the card names the refusal.
  await seed('coll-guard-block');
  await p.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-media-collections349.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
      return real.call(this, k, v);
    };
  });
  const blockedBefore = await read();
  assert.ok(hasRow(blockedBefore), 'seeded: the collection is on the card before the blocked press');
  const blocked = await pressRemove();
  assert.ok(blocked.clicked, 'the Remove chip is there under a blocked store');
  assert.ok(blocked.store.includes('Mix one'), 'blocked: the store keeps the collection it refused to drop - ' + JSON.stringify(blocked.store));
  assert.ok(hasRow(blocked), 'blocked: the row stays, because the store still holds it - ' + JSON.stringify(blocked.rows));
  assert.ok(/\(1\/8\)/.test(blocked.summary || ''), 'blocked: the count still says one - ' + blocked.summary);
  assert.ok(!/collection removed/i.test(says(blocked)), 'blocked: no removal is claimed - ' + says(blocked));
  assert.ok(/could not save/i.test(says(blocked)), 'blocked: the card names the refusal - ' + says(blocked));

  console.log('ok - a collection remove reads the store in room and blocked conditions');
});
