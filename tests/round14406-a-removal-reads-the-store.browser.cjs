// Guard: a removal takes away the row the store lost, and a refused removal says so instead of claiming one.
// Run with: node tests/round14406-a-removal-reads-the-store.browser.cjs
// GUARD-BUDGET 180
//
// Three conditions, because each one fails differently: a store with room, a store at zero headroom (a 16-byte write is
// refused), and a store that refuses every write - what a browser with storage switched off does. A removal shrinks the
// store, so zero headroom never refuses one; the blocked condition is the one that separates a real refusal path from a
// sentence that merely apologises.
//
// Two controls, both on the real rows of the app's own lists: the Recently watched row's Remove chip, and the Favourites
// row's star chip. Each press is read three ways - the store, the screen, the sentence - and the accept case is asserted
// too, so a fix that made every removal silent would fail this guard.
const assert = require('node:assert/strict');
const A = 'dQw4w9WgXcQ', B = '9bZkp7q19f0';
require('./round538-harness.cjs')(async ({ p }) => {
  const origin = await p.evaluate(() => location.origin);
  const seed = async (tag) => {
    await p.goto(origin + '/?cb=' + tag, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(1200);
    await p.evaluate(({ a, b }) => {
      const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
      lib.hist = [{ id: a, title: 'First video', ts: Date.now() - 7200000 }, { id: b, title: 'Second video', ts: Date.now() - 600000 }];
      lib.favs = [{ id: a, title: 'First video', ts: Date.now() - 500000 }];
      lib.queue = lib.queue || []; lib.later = lib.later || [];
      localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    }, { a: A, b: B });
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
    let hist = null, favs = null;
    try { const l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); hist = (l.hist || []).map((x) => x.id); favs = (l.favs || []).map((x) => x.id); } catch (e) { hist = 'unreadable'; }
    return {
      histRows: [...document.querySelectorAll('#histList li.lib-item')].map((li) => li.getAttribute('data-vid')),
      favRows: [...document.querySelectorAll('#favList li.lib-item')].map((li) => li.getAttribute('data-vid')),
      hist, favs,
      toasts: (window.__toasts || []).slice(-3),
    };
  });
  const said = (r) => (r.toasts || []).join(' | ');
  const claimsRemoval = (r) => /removed from history|removed from favourites/i.test(said(r));
  const namesRefusal = (r) => /could not save|could not remove|storage is full or blocked|would not store/i.test(said(r));
  const press = async (sel) => {
    await p.evaluate(() => { window.__toasts = []; });
    const hit = await p.evaluate((s) => { const b = document.querySelector(s); if (!b) return false; b.click(); return true; }, sel);
    await p.waitForTimeout(1500);
    const r = await read(); r.clicked = hit; return r;
  };

  // 1. Room: the row and the store lose the entry, and the app says it was removed.
  await seed('guard-room');
  const before = await read();
  assert.ok(before.histRows.includes(A) && before.hist.includes(A), 'seeded: the row is on screen and in the store');
  const room = await press('#histList li.lib-item[data-vid="' + A + '"] button.lib-act-remove');
  assert.ok(room.clicked, 'the Recently watched row carries its Remove chip');
  assert.ok(!room.histRows.includes(A), 'room: the row leaves the list - ' + JSON.stringify(room.histRows));
  assert.ok(!room.hist.includes(A), 'room: the store loses it - ' + JSON.stringify(room.hist));
  assert.ok(claimsRemoval(room), 'room: the app says the removal happened - ' + said(room));

  // 2. Room, the other control: the favourite star takes the entry out of favourites and the store.
  const favRoom = await press('#favList li.lib-item[data-vid="' + A + '"] button.lib-act');
  assert.ok(favRoom.clicked, 'the Favourites row carries its star chip');
  assert.ok(!favRoom.favRows.includes(A), 'room: the favourite row leaves - ' + JSON.stringify(favRoom.favRows));
  assert.ok(!favRoom.favs.includes(A), 'room: the store loses the favourite - ' + JSON.stringify(favRoom.favs));
  assert.ok(claimsRemoval(favRoom), 'room: the app says the favourite was removed - ' + said(favRoom));

  // 3. Blocked store: nothing is removed, so nothing may claim it - and the refusal is named.
  await seed('guard-block');
  await p.evaluate(() => {
    const real = Storage.prototype.setItem;
    window.__blocked = [];
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-library.v1') { window.__blocked.push(k); const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
      return real.call(this, k, v);
    };
  });
  const blockedBefore = await read();
  assert.ok(blockedBefore.hist.includes(B), 'seeded: the second row is in the store before the blocked press');
  const blocked = await press('#histList li.lib-item[data-vid="' + B + '"] button.lib-act-remove');
  assert.ok(blocked.clicked, 'the Remove chip is there under a blocked store');
  assert.ok(blocked.hist.includes(B), 'blocked: the store keeps the row it refused to drop - ' + JSON.stringify(blocked.hist));
  assert.ok(blocked.histRows.includes(B), 'blocked: the row stays on screen, because the store still holds it - ' + JSON.stringify(blocked.histRows));
  assert.ok(!claimsRemoval(blocked), 'blocked: the app does not claim a removal that did not happen - ' + said(blocked));
  assert.ok(namesRefusal(blocked), 'blocked: the refusal is named - ' + said(blocked));

  const blockedFav = await press('#favList li.lib-item[data-vid="' + A + '"] button.lib-act');
  assert.ok(blockedFav.clicked, 'the star chip is there under a blocked store');
  assert.ok(blockedFav.favs.includes(A), 'blocked: the store keeps the favourite - ' + JSON.stringify(blockedFav.favs));
  assert.ok(blockedFav.favRows.includes(A), 'blocked: the favourite row stays - ' + JSON.stringify(blockedFav.favRows));
  assert.ok(!claimsRemoval(blockedFav), 'blocked: no removal is claimed for the favourite either - ' + said(blockedFav));

  // 4. Zero headroom: a removal shrinks the store, so it must still land - and say so.
  await seed('guard-full');
  await p.evaluate(() => {
    for (let i = 0; i < 12; i++) { try { localStorage.setItem('__filler__', 'x'.repeat(1 << (10 + i))); } catch (e) { break; } }
    let lo = 0, hi = 4 * 1024 * 1024;
    while (hi - lo > 4096) { const mid = Math.floor((lo + hi) / 2); try { localStorage.setItem('__filler__', 'x'.repeat(mid)); lo = mid; } catch (e) { hi = mid; } }
    for (let n = 0; n < 8000; n++) { try { localStorage.setItem('__fill' + n, 'z'.repeat(512)); } catch (e) { break; } }
    for (let m = 0; m < 8000; m++) { try { localStorage.setItem('__tiny' + m, 'q'.repeat(16)); } catch (e) { break; } }
    for (let b = 0; b < 8000; b++) { try { localStorage.setItem('__byte' + b, 'b'); } catch (e) { break; } }
  });
  const headroom = await p.evaluate(() => { try { localStorage.setItem('__probe16', 'p'.repeat(16)); localStorage.removeItem('__probe16'); return 'room'; } catch (e) { return 'none'; } });
  assert.equal(headroom, 'none', 'the store is at zero headroom: a 16-byte write is refused');
  const full = await press('#histList li.lib-item[data-vid="' + B + '"] button.lib-act-remove');
  assert.ok(!full.hist.includes(B), 'zero headroom: a removal shrinks the store, so it lands - ' + JSON.stringify(full.hist));
  assert.ok(!full.histRows.includes(B), 'zero headroom: the row leaves the list - ' + JSON.stringify(full.histRows));
  assert.ok(claimsRemoval(full), 'zero headroom: the app says the removal happened - ' + said(full));

  console.log('PASS - removals read the store in room, blocked and zero-headroom conditions');
});
