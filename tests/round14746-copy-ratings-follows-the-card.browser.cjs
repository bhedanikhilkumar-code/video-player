// Round 14746 (w11): Copy ratings copies the card, not the store.
//
// The "Copy ratings" chip built its list from the raw favourites store, so with a search on it copied every rated
// favourite the card was hiding - and with nothing left on screen it still said "Rated favourites copied". The other copy
// chips in this card have followed the card since rounds 5643 and 5649. This one does now, and its empty case names the
// filter instead of the list (round 14712's shape).
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const favs = [
    { id: 'vid99200001', title: 'Alpha one', at: Date.now() },
    { id: 'vid99200002', title: 'Beta two', at: Date.now() }
  ];
  await p.evaluate((F) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: F, later: [], hist: [] }));
    localStorage.setItem('vp-rate.v1', JSON.stringify({ vid99200001: 5, vid99200002: 3 }));
  }, favs);
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1400);
  await p.fill('#libSearch', 'zzz');
  await p.waitForTimeout(500);
  const state = await p.evaluate(() => ({
    rows: document.querySelectorAll('#favList li[data-vid]').length,
    hidden: Array.prototype.filter.call(document.querySelectorAll('#favList li[data-vid]'), (li) => li.style.display === 'none').length
  }));
  assert.equal(state.rows, 2, 'the card still holds both rows, got: ' + JSON.stringify(state));
  assert.equal(state.hidden, 2, 'the search hides both, got: ' + JSON.stringify(state));
  await p.evaluate(() => {
    const e = document.getElementById('libError');
    if (e) { e.textContent = ''; e.hidden = true; }
    const t = document.getElementById('vpToast');
    if (t) t.textContent = '';
    try { if (window.vpExpandSection) window.vpExpandSection('library'); } catch (err) {}
    const b = document.getElementById('favCopyRatedBtn');
    const d = b && b.closest('details'); if (d) d.open = true;
    if (b) b.click();
  });
  await p.waitForTimeout(700);
  const out = await p.evaluate(() => ({
    err: (document.getElementById('libError') || {}).textContent || '',
    toast: (document.getElementById('vpToast') || {}).textContent || ''
  }));
  assert.ok(!/copied/i.test(out.toast), 'the chip does not claim a copy of rows the card hides, got: ' + JSON.stringify(out.toast));
  assert.ok(/filters hide/.test(out.err), 'the refusal names the filter, got: ' + JSON.stringify(out.err));
  console.log('PASS round 14746: Copy ratings follows the card');
});
