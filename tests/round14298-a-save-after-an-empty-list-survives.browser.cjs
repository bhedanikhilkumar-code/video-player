/* Round 14298 (w12): a row another tab saved right after this tab emptied a list stays saved.
 *
 * Measured on the base with two real tabs on one library: remove the last favourite in tab A, then press "Save" on the same
 * video in tab B's history. B writes the row and says "Added to favourites: Gamma"; A's storage listener takes the arriving
 * row for one its clear removed and writes the store back without it, so the row vanishes in both tabs while B's note says
 * it was saved. A list that a single removal emptied is a clear to the library, and the ten-second reassert that keeps a
 * clear stuck was undoing a deliberate re-add as well.
 *
 * Now the listener asks whether the copy it is holding was written by a tab that knew about the clear (the clear is written
 * into the store as cleared7472, and every later save carries the mark): a copy that carries it and holds the row again is a
 * re-add and is kept, while a copy from a tab that never saw the clear is still filtered. The guard drives the real two-tab
 * case and then watches for the rest of the reassert window, so a delayed wipe would still be caught. */
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

const G = { id: 'ccccccccccc', title: 'Gamma', url: 'https://www.youtube.com/watch?v=ccccccccccc' };

const ready = async (q) => {
  await q.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await q.waitForTimeout(400);
  await q.evaluate(() => {
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    const c = document.getElementById('controls');
    if (c) { c.hidden = false; c.removeAttribute('hidden'); c.style.display = 'flex'; }
  });
  // the boot's own "still undoable after the reload" offer has its turn first, so it cannot be mistaken for this round's note
  await q.waitForTimeout(3200);
  await q.evaluate(() => { try { sessionStorage.removeItem('vp-undo-keep.v1'); } catch (e) {} const t = document.getElementById('vpToast'); if (t) t.classList.remove('show'); });
  await q.waitForTimeout(300);
};
const store = (q) => q.evaluate(() => {
  try { const s = JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); return { favs: (s.favs || []).map((x) => x.id), hist: (s.hist || []).map((x) => x.id) }; } catch (e) { return {}; }
});
const note = (q) => q.evaluate(() => {
  const t = document.getElementById('vpToast');
  return { shown: t.classList.contains('show'), text: (t.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80) };
});

(async () => {
  await harness(async ({ p, c, origin }) => {
    await fake.install(p);
    await p.evaluate((g) => {
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [g], later: [], hist: [g] }));
    }, G);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await ready(p);

    // the second tab, on the same library
    const B = await c.newPage();
    B.setDefaultTimeout(8000);
    await fake.install(B);
    await B.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await ready(B);

    assert.deepEqual((await store(p)).favs, [G.id], 'the favourite is there in both tabs to begin with');

    // tab A removes the last favourite, so the list is empty - a clear as far as the library is concerned
    await p.locator('#favList').locator('button', { hasText: /^Remove$/ }).first().click();
    await p.waitForTimeout(700);
    assert.deepEqual((await store(p)).favs, [], 'the removal emptied the list');

    // tab B saves the same video from its history
    /* The note is recorded as it appears, not read after a sleep: measured on the tip at 2026-01-01 03:13 IST, the row is saved
       in both tabs and B's note "Added to favourites: Gamma" IS shown - and is cleared again inside 1.5 s, so the old read slept
       past it and reported an empty toast ("shown": false, text ""). A note lives 2200 ms at most and something in this flow
       clears it sooner; the claim is that B says the row was saved, so the record of the line is what is asserted. */
    await B.evaluate(() => {
      window.__said14298 = [];
      const t = document.getElementById('vpToast');
      const rec = () => {
        const x = (t.textContent || '').replace(/\s+/g, ' ').trim();
        if (x && window.__said14298[window.__said14298.length - 1] !== x) window.__said14298.push(x);
      };
      new MutationObserver(rec).observe(t, { childList: true, subtree: true, characterData: true, attributes: true });
      rec();
    });
    await B.locator('#histList button[aria-label^="☆ Save"]').first().click();
    await B.waitForTimeout(1500);
    const said14298 = await B.evaluate(() => window.__said14298);
    assert.ok(said14298.some((n) => /Added to favourites/i.test(n)), 'tab B says the row was saved: ' + JSON.stringify(said14298));

    const inB = await store(B), inA = await store(p);
    assert.deepEqual(inB.favs, [G.id],
      'the row tab B just saved is in the library, not wiped by tab A: ' + JSON.stringify({ inB, inA }));
    assert.deepEqual(inA.favs, [G.id],
      'tab A does not wipe the row tab B just saved (its reassert ran against a copy that already knew about the clear): ' + JSON.stringify(inA));

    // and it stays saved for the rest of the ten-second window, so a delayed wipe is caught too
    await p.waitForTimeout(4000);
    assert.deepEqual((await store(p)).favs, [G.id], 'the row is still saved four seconds later');
    assert.deepEqual((await store(B)).favs, [G.id], 'in both tabs');

    // tab A shows it, not just the store
    const painted = await p.evaluate(() => {
      const rows = [...document.querySelectorAll('#favList [data-id]')].map((n) => n.getAttribute('data-id'));
      const text = (document.getElementById('favList') || {}).textContent || '';
      return { rows, says: /Gamma/.test(text) };
    });
    assert.ok(painted.rows.includes(G.id) || painted.says, 'tab A paints the row tab B saved: ' + JSON.stringify(painted));

    // the row survives a reload of the tab that emptied the list
    await p.reload({ waitUntil: 'domcontentloaded' });
    await ready(p);
    assert.deepEqual((await store(p)).favs, [G.id], 'and it is still there after a reload');

    console.log('PASS a row another tab saved right after this tab emptied the list stays saved, is painted, and survives a reload');
  });
})();
