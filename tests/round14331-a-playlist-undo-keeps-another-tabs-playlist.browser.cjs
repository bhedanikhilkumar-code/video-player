/* Round 14331 (w12): undoing a playlist delete does not take another tab's playlist with it.
 *
 * Measured with two real tabs on one playlist store: delete a playlist in the first tab, save a new playlist in the second
 * while the undo is still offered, then press Undo in the first. The deleted playlist comes back and the second tab's new
 * one is still there - the undo puts its row back into the list the tab holds now (which the storage listener has already
 * brought up to date), it does not write a copy of the list it captured when the row went.
 *
 * Nothing in this seam had a guard for that before, and the same family has been fixed one site at a time elsewhere (the
 * queue's snapshot undos, round 11239's ratchet), so this one is pinned here: the undo is checked through the store both
 * tabs read and through the rows both tabs paint.
 *
 * Proved able to fail: on a tree with the undo's restore removed, the guard goes red on "the deleted playlist is back".
 * Measured while proving it, and worth writing down: a tree whose undo writes the captured row back over the list
 * (`playlists = [gone]`) still passes, because the second tab's copy is put back by the store's own repair. So this guard
 * pins the outcome a person sees rather than trapping that one class of write, and the repair is the reason the class does
 * not reach the person here. */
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
  await q.waitForTimeout(3000);
  // the boot's own "still undoable after the reload" offer has its turn first, so it cannot be mistaken for this round's note
  await q.evaluate(() => { try { sessionStorage.removeItem('vp-undo-keep.v1'); } catch (e) {} const t = document.getElementById('vpToast'); if (t) t.classList.remove('show'); });
  await q.waitForTimeout(300);
};
const names = (q) => q.evaluate(() => {
  try { const s = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]'); return (Array.isArray(s) ? s : []).map((p) => p && (p.name || p.title)); } catch (e) { return ['unreadable']; }
});
const painted = (q) => q.evaluate(() => [...document.querySelectorAll('#plList .pl-item')].map((n) => (n.getAttribute('data-name') || n.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 20)));
const note = (q) => q.evaluate(() => {
  const t = document.getElementById('vpToast'); const u = t && t.querySelector('.vp-undo');
  return { shown: !!(t && t.classList.contains('show')), text: (t && t.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80), undo: !!u };
});

(async () => {
  await harness(async ({ p, c, origin }) => {
    await fake.install(p);
    await p.evaluate((g) => {
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [g], favs: [], later: [], hist: [] }));
      localStorage.setItem('vp-playlists.v1', JSON.stringify([{ id: 'pl1', name: 'Mix', items: [g] }]));
    }, G);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await ready(p);

    const B = await c.newPage();
    B.setDefaultTimeout(8000);
    await fake.install(B);
    await B.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await ready(B);
    assert.deepEqual(await names(p), ['Mix'], 'the playlist is there in the first tab to begin with');
    assert.deepEqual(await names(B), ['Mix'], 'and in the second');

    // the first tab deletes it, answering the confirmation the row asks for
    await p.evaluate(() => { const b = document.querySelector('#plList button[aria-label^="Delete"]'); if (b) b.click(); });
    await p.waitForTimeout(600);
    await p.evaluate(() => {
      const bg = document.getElementById('vpAskBg') || document;
      const b = [...bg.querySelectorAll('button')].find((x) => /^(delete|remove|yes|ok)\b/i.test((x.getAttribute('aria-label') || x.textContent || '').trim()));
      if (b) b.click();
    });
    await p.waitForTimeout(800);
    assert.deepEqual(await names(p), [], 'the playlist is deleted');
    const offered = await note(p);
    assert.ok(offered.undo && /Playlist deleted/i.test(offered.text), 'and an Undo is offered for it: ' + JSON.stringify(offered));

    // the second tab saves a playlist of its own while that undo is still on the line
    await B.fill('#plName', 'MixB');
    await B.click('#plSaveBtn');
    await B.waitForTimeout(900);
    assert.deepEqual(await names(p), ['MixB'], 'the first tab sees the playlist the second one saved: ' + JSON.stringify(await names(p)));

    // and the undo in the first tab puts its own playlist back without taking that one
    const undo = p.locator('#vpToast .vp-undo');
    assert.equal(await undo.count(), 1, 'the offer is still on the line');
    await undo.first().click();
    await p.waitForTimeout(900);

    const inA = await names(p), inB = await names(B);
    assert.ok(inA.includes('Mix'), 'the deleted playlist is back: ' + JSON.stringify(inA));
    assert.ok(inA.includes('MixB'), 'the other tab\'s playlist is still there: ' + JSON.stringify(inA));
    assert.deepEqual(inB.slice().sort(), ['Mix', 'MixB'], 'and the second tab reads both: ' + JSON.stringify(inB));

    await p.waitForTimeout(1200);
    assert.deepEqual((await names(p)).slice().sort(), ['Mix', 'MixB'], 'still both a moment later');
    const rowsA = await painted(p), rowsB = await painted(B);
    assert.equal(rowsA.length, 2, 'the first tab paints both rows: ' + JSON.stringify(rowsA));
    assert.equal(rowsB.length, 2, 'and so does the second: ' + JSON.stringify(rowsB));

    console.log('PASS undoing a playlist delete puts that playlist back and leaves the playlist another tab saved alone');
  });
})();
