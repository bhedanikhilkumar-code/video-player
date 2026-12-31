/* Round 14265 (w12): a second undo note no longer eats the first.
 *
 * Measured on the base: remove a favourite, then a Watch later row 250 ms later. The second note replaces the first, exactly
 * one Undo chip exists, and it restores only the Watch later row - the favourite is gone for good, under a note that had
 * promised "Removed from favourites - Undo (Alt+Z)".
 *
 * The earlier offer now comes back: when a note with an Undo is displaced by another, its offer is put behind the newer one
 * in the note queue (the queue already holds a keep note until the line is free), so after the second note's time the first
 * note returns with its own Undo, and both removals stay undoable. The queue's own cap still applies, and a note dropped by it
 * is already counted and reported by round 9808. */
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p }) => {
    await fake.install(p);
    await p.evaluate(() => {
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [{ id: 'ccccccccccc', title: 'Gamma' }], later: [{ id: 'ddddddddddd', title: 'Delta' }], hist: [] }));
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(400);
    await p.evaluate(() => {
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      const c = document.getElementById('controls');
      if (c) { c.hidden = false; c.removeAttribute('hidden'); c.style.display = 'flex'; }
    });
    const store = () => p.evaluate(() => { try { const s = JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); return { favs: (s.favs || []).map((x) => x.id), later: (s.later || []).map((x) => x.id) }; } catch (e) { return {}; } });
    const note = () => p.evaluate(() => {
      const t = document.getElementById('vpToast');
      const u = t.querySelector('.vp-undo');
      return { shown: t.classList.contains('show'), text: (t.textContent || '').replace(/\s+/g, ' ').trim(),
               undo: !!u, undoLabel: u ? (u.getAttribute('aria-label') || '') : '' };
    });
    const undoButtons = () => p.locator('#vpToast .vp-undo').count();

    // let the boot's own "still undoable after the reload" offer have its turn, then clear it so it cannot be mistaken for
    // the note this round is about
    await p.waitForTimeout(3200);
    await p.evaluate(() => { try { sessionStorage.removeItem('vp-undo-keep.v1'); } catch (e) {} const t = document.getElementById('vpToast'); if (t) t.classList.remove('show'); });
    await p.waitForTimeout(300);
    const seeded = await store();
    assert.deepEqual(seeded, { favs: ['ccccccccccc'], later: ['ddddddddddd'] }, 'both rows are there to begin with');

    // two removals, a quarter of a second apart
    await p.locator('#favList').locator('button', { hasText: /^Remove$/ }).first().click();
    await p.waitForTimeout(250);
    await p.locator('#laterList').locator('button', { hasText: /^Remove$/ }).first().click();
    await p.waitForTimeout(500);
    const now = await note();
    const afterBoth = await store();
    assert.deepEqual(afterBoth, { favs: [], later: [] }, 'both rows are removed');
    assert.equal(await undoButtons(), 1, 'exactly one Undo is on the line at a time: ' + JSON.stringify(now));
    assert.match(now.text, /Watch later/, 'and it is the newer removal that owns it: ' + JSON.stringify(now.text));

    // the newer note's undo works
    await p.locator('#vpToast .vp-undo').first().click();
    await p.waitForTimeout(600);
    const afterFirstUndo = await store();
    assert.deepEqual(afterFirstUndo.later, ['ddddddddddd'], 'the newer removal is undone: ' + JSON.stringify(afterFirstUndo));

    // and the earlier offer comes back on its own, with its own undo
    let back = null;
    for (let i = 0; i < 40; i++) {
      back = await note();
      if (back.undo && /^Removed from favourites/.test(back.text) && !/reload/i.test(back.text)) break;
      await p.waitForTimeout(250);
    }
    assert.ok(back && back.undo && /^Removed from favourites/.test(back.text), 'the earlier offer comes back with its own undo instead of being lost: ' + JSON.stringify(back));
    const backStore = await store();
    assert.deepEqual(backStore.favs, [], 'and the favourite is still removed at that point: ' + JSON.stringify(backStore));
    await p.locator('#vpToast .vp-undo').first().click();
    await p.waitForTimeout(600);
    const finalStore = await store();
    assert.deepEqual(finalStore, { favs: ['ccccccccccc'], later: ['ddddddddddd'] }, 'both removals are undone in the end: ' + JSON.stringify(finalStore));

    console.log('PASS two removals in a row each keep their own undo: the newer one owns the line, the earlier offer comes back afterwards, and both rows return');
  });
})();
