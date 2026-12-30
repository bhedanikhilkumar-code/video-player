// GUARD-BUDGET: 120 s - it boots the page three times (one per note), seeds a small library each time, and reads what each
// of the select panel's three notes says. Measured on the base: "Added to the queue 1", "Moved 1", "Removed 1" - a bare
// number with no noun and, for a move, no word for where the videos went.
// Run: node tests/round16099-select-panel-notes-say-what-they-moved.browser.cjs
// Round 16099 (w16): the select panel's notes said a number and nothing else. A screen reader user who ticked two favourites
// and pressed Move to the other list heard "Moved 2 - press Alt+Z to undo.", which names neither the videos nor the list
// they landed in; Add to queue read "Added to the queue 1", a dangling count after the destination. Each note now says how
// many videos, what happened to them, and (for a move) which list they went to, and keeps the undo key it promised.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const seed = async () => {
    await p.evaluate(() => {
      const mk = (t, id) => ({ id, title: t, ts: Date.now() });
      localStorage.setItem('vp-library.v1', JSON.stringify({
        queue: [mk('Queue One', 'aaaaaaaaaa1')],
        favs: [mk('Fav One', 'bbbbbbbbbb1'), mk('Fav Two', 'bbbbbbbbbb2'), mk('Fav Three', 'bbbbbbbbbb3')],
        later: [mk('Later One', 'cccccccccc1')],
        hist: [],
      }));
    });
    await boot();
    await p.waitForTimeout(1200);
  };

  const listen = () => p.evaluate(() => {
    window.__heard = [];
    if (window.__moW) window.__moW.disconnect();
    window.__moW = new MutationObserver((ms) => {
      ms.forEach((m) => {
        const host = (m.target.nodeType === 3 ? m.target.parentElement : m.target);
        if (!host) return;
        const root = host.closest('[aria-live],[role="status"],[role="alert"]');
        if (!root) return;
        const live = (root.getAttribute('aria-live') || '').toLowerCase();
        const role = (root.getAttribute('role') || '').toLowerCase();
        const liveish = live === 'polite' || live === 'assertive' || ((role === 'status' || role === 'alert') && live !== 'off');
        if (!liveish) return;
        const r = root.getBoundingClientRect();
        if (!(r.width > 0 && r.height > 0)) return;
        const t = (root.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 120);
        if (t) window.__heard.push(t);
      });
    });
    Array.from(document.querySelectorAll('[aria-live],[role="status"],[role="alert"]')).forEach((e) => window.__moW.observe(e, { childList: true, subtree: true, characterData: true }));
  });
  const heard = () => p.evaluate(() => Array.from(new Set(window.__heard)));

  // open the select panel on Favourites and tick the first n rows
  const tick = async (n) => {
    await p.locator('[data-scope="favs"]').click();
    await p.waitForTimeout(600);
    await p.locator('#selBtn').click();
    await p.waitForTimeout(1200);
    for (let i = 0; i < n; i++) { await p.locator('.sel-cb').nth(i).check(); await p.waitForTimeout(250); }
    await p.waitForTimeout(600);
    await listen();
  };
  const note = async () => (await heard()).find((t) => /undo/i.test(t)) || '';

  // ---------- 1. Add to queue ----------
  await boot();
  await seed();
  await tick(1);
  await p.locator('#selQueue').click();
  await p.waitForTimeout(1500);
  const addNote = await note();
  assert.match(addNote, /Added to the queue: 1 video/, 'the note says how many videos went into the queue, not a number dangling after the destination - heard ' + JSON.stringify(addNote));
  assert.match(addNote, /Alt\+Z to undo/, 'and it still promises the undo key, heard ' + JSON.stringify(addNote));

  // ---------- 2. Move to the other list, two rows ----------
  await seed();
  await tick(2);
  await p.locator('#selMove').click();
  await p.waitForTimeout(1500);
  const moveNote = await note();
  assert.match(moveNote, /\bMoved 2 videos to Watch later\b/, 'the move names the videos and the list they went to - heard ' + JSON.stringify(moveNote));
  assert.match(moveNote, /Alt\+Z to undo/, 'and it still promises the undo key, heard ' + JSON.stringify(moveNote));

  // ---------- 3. Remove, one row ----------
  await seed();
  await tick(1);
  await p.locator('#selRemove').click();
  await p.waitForTimeout(1500);
  const removeNote = await note();
  assert.match(removeNote, /Removed: 1 video/, 'the removal names what it removed, not a bare count - heard ' + JSON.stringify(removeNote));
  assert.match(removeNote, /Alt\+Z to undo/, 'and it still promises the undo key, heard ' + JSON.stringify(removeNote));

  console.log('PASS round16099: the select panel says how many videos it moved, added or removed, names the list a move landed in, and keeps the undo key');
});
