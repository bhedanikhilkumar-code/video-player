// Round 15049 (w11): the three library cards' "Add all" chips add the rows the search hid.
//
// Favourites, Watch later and Recently watched each carry a "Play all" and an "Add all" chip, built from one listTools table.
// Both handlers passed the card's view and never the search, so with a search that hid every row "Add all" put the hidden
// videos in the queue and said nothing at all: no toast, no refusal, the queue simply grew.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const hist = [{ id: 'vid99660001', title: 'Seen one', ts: Date.now(), t: 60, dur: 600 },
                { id: 'vid99660002', title: 'Seen two', ts: Date.now() - 60000, t: 90, dur: 600 }];
  const favs = [{ id: 'vid99660003', title: 'Fav one', at: Date.now() }, { id: 'vid99660004', title: 'Fav two', at: Date.now() }];
  const later = [{ id: 'vid99660005', title: 'Later one', at: Date.now() }, { id: 'vid99660006', title: 'Later two', at: Date.now() }];
  await p.evaluate((D) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid99660000', title: 'Queue row' }], favs: D.f, later: [], hist: D.h }));
  }, { f: favs, h: hist });
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1400);
  const press = async (card, listId, label) => {
    const hit = await p.evaluate((D) => {
      const row = document.querySelector('[data-for="' + D.card + '"]');
      if (!row) return false;
      let target = null;
      Array.prototype.slice.call(row.querySelectorAll('button')).forEach((b) => {
        if (!target && (b.textContent || '').trim() === D.label) target = b;
      });
      if (!target) return false;
      const t = document.getElementById('vpToast'); if (t) t.textContent = '';
      const e = document.getElementById('libError'); if (e) { e.textContent = ''; e.hidden = true; }
      const d = row.closest('details'); if (d) d.open = true;
      try { if (window.vpExpandSection) window.vpExpandSection('library'); } catch (err) {}
      target.click();
      return true;
    }, { card: card, label: label || 'Add all' });
    await p.waitForTimeout(800);
    const out = await p.evaluate((lid) => {
      const t = document.getElementById('vpToast');
      const e = document.getElementById('libError');
      const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
      const rows = document.querySelectorAll('#' + lid + ' li[data-vid]');
      return { toast: t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '',
               err: e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : '',
               queue: (lib.queue || []).length,
               queueIds: (lib.queue || []).map((x) => x.id),
               shown: Array.prototype.filter.call(rows, (li) => li.style.display !== 'none').length };
    }, listId);
    return { hit, ...out };
  };
  // 1. a search that hides every history row: Add all adds nothing
  await p.fill('#libSearch', 'zzz');
  await p.waitForTimeout(700);
  const histHidden = await press('lhHist', 'histList');
  assert.equal(histHidden.shown, 0, 'the search hides every history row');
  assert.equal(histHidden.queue, 1, 'Add all adds no hidden history video, got: ' + JSON.stringify(histHidden));
  // 2. Play all is the same table and the same view: it must not replace the queue with hidden rows either
  const played = await press('lhHist', 'histList', 'Play all');
  assert.equal(played.queue, 1, 'Play all puts no hidden history video in the queue, got: ' + JSON.stringify(played));
  assert.deepEqual(played.queueIds, ['vid99660000'], 'and the queue it replaced nothing with is untouched, got: ' + JSON.stringify(played));
  // 3. the Favourites card, on its own store, so this case cannot lean on the one above
  await p.evaluate((F) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid99660010', title: 'Queue row' }], favs: F, later: [], hist: [] }));
  }, favs);
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1400);
  await p.fill('#libSearch', 'zzz');
  await p.waitForTimeout(700);
  const favHidden = await press('lhFavs', 'favList');
  assert.equal(favHidden.queue, 1, 'Add all adds no hidden favourite, got: ' + JSON.stringify(favHidden));
  assert.deepEqual(favHidden.queueIds, ['vid99660010'], 'and the queue is untouched, got: ' + JSON.stringify(favHidden));
  await p.fill('#libSearch', '');
  await p.waitForTimeout(700);
  const favShown = await press('lhFavs', 'favList');
  assert.equal(favShown.queue, 3, 'with the search cleared the two favourites are added, got: ' + JSON.stringify(favShown));
  // 4. the Watch later card, on its own store
  await p.evaluate((L) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid99660020', title: 'Queue row' }], favs: [], later: L, hist: [] }));
  }, later);
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1400);
  await p.fill('#libSearch', 'zzz');
  await p.waitForTimeout(700);
  const laterHidden = await press('lhLater', 'laterList');
  assert.equal(laterHidden.queue, 1, 'Add all adds no hidden Watch later row, got: ' + JSON.stringify(laterHidden));
  await p.fill('#libSearch', '');
  await p.waitForTimeout(700);
  const laterShown = await press('lhLater', 'laterList');
  assert.equal(laterShown.queue, 3, 'with the search cleared the two Watch later rows are added, got: ' + JSON.stringify(laterShown));
  // 5. nothing hidden on the history card: the same chip still adds the card
  await p.fill('#libSearch', '');
  await p.waitForTimeout(700);
  const histShown = await press('lhHist', 'histList');
  assert.equal(histShown.queue, 3, 'with the search cleared the two history rows are added, got: ' + JSON.stringify(histShown));
  console.log('PASS round 15049: Play all and Add all follow the search on all three library cards');
});
