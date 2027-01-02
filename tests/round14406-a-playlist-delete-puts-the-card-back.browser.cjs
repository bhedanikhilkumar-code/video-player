// Guard: deleting a playlist takes it out of the store and the card, a refused write puts the card back where it was,
// and Undo restores the row and the store together.
// Run with: node tests/round14406-a-playlist-delete-puts-the-card-back.browser.cjs
// GUARD-BUDGET 180
//
// A delete rewrites the whole playlist store, so a store that refuses every write is the condition that matters: the row
// must come back at its own index (not merely a sentence), because the store still holds it. The accept case is asserted
// too, and the Undo after it, so a fix that made every delete silent or left the row gone would fail here.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const origin = await p.evaluate(() => location.origin);
  const seed = async (tag) => {
    await p.goto(origin + '/?cb=' + tag, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(1200);
    await p.evaluate(() => {
      localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Morning mix', items: [{ id: 'dQw4w9WgXcQ', title: 'First video' }, { id: '9bZkp7q19f0', title: 'Second video' }] }]));
    });
    await p.goto(origin + '/?cb=' + tag + 'b', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(1600);
    await p.evaluate(() => {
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
    try { store = (JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]') || []).map((x) => x.name); } catch (e) { store = 'unreadable'; }
    return {
      cards: [...document.querySelectorAll('#plList li')].map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim()),
      store,
      toasts: (window.__toasts || []).slice(-3),
    };
  });
  const hasCard = (r, name) => (r.cards || []).some((c) => c.indexOf(name) === 0);
  const said = (r) => (r.toasts || []).join(' | ');
  const pressDelete = async () => {
    await p.evaluate(() => { window.__toasts = []; });
    const pressed = await p.evaluate(() => {
      const li = document.querySelector('#plList li');
      if (!li) return false;
      const b = [...li.querySelectorAll('button')].find((x) => /(^|\s)pl-del(\s|$)/.test(x.className) && /delete|हटा|काढ/i.test(x.textContent || ''));
      if (!b) return false;
      b.click(); return true;
    });
    await p.waitForTimeout(600);
    const answered = await p.evaluate(() => {
      for (const el of document.querySelectorAll('.vp-ask-card, dialog, [role="dialog"]')) {
        const vis = el.offsetParent !== null || getComputedStyle(el).display !== 'none';
        if (!vis) continue;
        const bs = [...el.querySelectorAll('button')];
        const pick = bs.find((b) => /delete|हटा|काढ/i.test(b.textContent || '')) || bs[bs.length - 1];
        if (pick) { pick.click(); return true; }
      }
      return false;
    });
    await p.waitForTimeout(1500);
    const r = await read(); r.pressed = pressed; r.answered = answered; return r;
  };

  // 1. Room: the card and the store both lose it, and the app says it was deleted.
  await seed('pl-guard-room');
  const before = await read();
  assert.ok(hasCard(before, 'Morning mix') && before.store.includes('Morning mix'), 'seeded: the playlist is on screen and in the store');
  const room = await pressDelete();
  assert.ok(room.pressed && room.answered, 'the delete is a real press with its confirm answered');
  assert.ok(!hasCard(room, 'Morning mix'), 'room: the card leaves the list - ' + JSON.stringify(room.cards));
  assert.ok(!room.store.includes('Morning mix'), 'room: the store loses it - ' + JSON.stringify(room.store));
  assert.ok(/deleted/i.test(said(room)), 'room: the app says it was deleted - ' + said(room));

  // 2. Undo: the row comes back and the store with it.
  await p.evaluate(() => {
    const bs = [...document.querySelectorAll('button, a')].filter((b) => /undo|पूर्ववत|Alt\+Z/i.test((b.textContent || '') + (b.getAttribute('aria-label') || '')));
    const b = bs[bs.length - 1]; if (b) b.click();
  });
  await p.waitForTimeout(1500);
  const undone = await read();
  assert.ok(hasCard(undone, 'Morning mix'), 'undo: the card is back - ' + JSON.stringify(undone.cards));
  assert.ok(undone.store.includes('Morning mix'), 'undo: the store holds it again - ' + JSON.stringify(undone.store));

  // 3. Blocked store: the card goes back at its own place, and no delete is claimed.
  await seed('pl-guard-block');
  await p.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-playlists.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
      return real.call(this, k, v);
    };
  });
  const blockedBefore = await read();
  assert.ok(hasCard(blockedBefore, 'Morning mix'), 'seeded: the playlist is on screen before the blocked press');
  const blocked = await pressDelete();
  assert.ok(blocked.pressed && blocked.answered, 'the blocked press is a real press with its confirm answered');
  assert.ok(blocked.store.includes('Morning mix'), 'blocked: the store keeps the playlist it refused to drop - ' + JSON.stringify(blocked.store));
  assert.ok(hasCard(blocked, 'Morning mix'), 'blocked: the card comes back, because the store still holds it - ' + JSON.stringify(blocked.cards));
  assert.ok(!/deleted/i.test(said(blocked)), 'blocked: the app does not claim a delete that did not happen - ' + said(blocked));

  console.log('PASS - a playlist delete reads the store in room, undo and blocked conditions');
});
