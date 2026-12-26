// Round 14728 (w11): the favourites chips say the filter hid the rows, not that the list is empty.
//
// Shuffle play favourites, Queue unwatched favourites and Queue the best-rated favourites each narrow the list with
// libSearchNarrow5638 and, when nothing survives, said the list itself was empty. With a search on, the card still holds
// the rows it drew - they are display:none - so the empty sentence is a lie about a list that is not empty. Round 14712
// fixed the copy and export helpers the same way.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const favs = [
    { id: 'vid97000001', title: 'Fav one', at: Date.now() },
    { id: 'vid97000002', title: 'Fav two', at: Date.now() },
    { id: 'vid97000003', title: 'Fav three', at: Date.now() }
  ];
  await p.evaluate((F) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: F, later: [], hist: [] }));
    localStorage.setItem('vp-rate.v1', JSON.stringify({ vid97000001: 5 }));
  }, favs);
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1400);
  await p.fill('#libSearch', 'zzz');
  await p.waitForTimeout(500);
  const state = await p.evaluate(() => ({
    rows: document.querySelectorAll('#favList li[data-vid]').length,
    hidden: Array.prototype.filter.call(document.querySelectorAll('#favList li[data-vid]'), (li) => li.style.display === 'none').length
  }));
  assert.equal(state.rows, 3, 'the card still holds its three rows, got: ' + JSON.stringify(state));
  assert.equal(state.hidden, 3, 'the search hides all three, got: ' + JSON.stringify(state));
  for (const id of ['favShufBtn', 'favQueueUnwBtn', 'favQueueTopBtn']) {
    await p.evaluate((bid) => {
      const e = document.getElementById('libError');
      if (e) { e.textContent = ''; e.hidden = true; }
      try { if (window.vpExpandSection) window.vpExpandSection('library'); } catch (err) {}
      const b = document.getElementById(bid);
      const d = b && b.closest('details'); if (d) d.open = true;
      if (b) b.click();
    }, id);
    await p.waitForTimeout(450);
    const said = await p.evaluate(() => { const e = document.getElementById('libError'); return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : ''; });
    assert.ok(/filters hide/.test(said), id + ': the refusal names the filter, got: ' + JSON.stringify(said));
  }
  console.log('PASS round 14728: the favourites chips name the filter that hid the rows');
});
