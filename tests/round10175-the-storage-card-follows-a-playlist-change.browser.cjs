// Round 10175: the storage card painted on load, on its own toggle, on a resize, on another tab's write and - since
// round 10165 - when the shelf changed, because that one write site calls the exposed paint. Every other store it
// lists could change in this tab with the card saying nothing: save a playlist, add to a collection, edit the queue,
// write a history row, and the sizes and the count stayed what they were at load, in the one place a person looks to
// see what this device is holding. The names are registered here as one set, the same set the storage check card
// listens for (round 10169), instead of a write site at a time.
// Observable: adding a video to a playlist with the card open has to move the Playlists row, because that save
// announces itself (round 10167) and the store really grows.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const big = 'Queued one ' + 'x'.repeat(1500);
  await p.evaluate((title) => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [{ id: 'qued0000001', title }], hist: [], later: [] }));
    const items = Array.from({ length: 40 }, (_, i) => ({ id: 'id' + String(i).padStart(9, '0'), title: 'Item ' + i + ' ' + 'y'.repeat(150) }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Trip', items }]));
  }, big);
  await boot();
  await p.waitForTimeout(1000);
  await p.evaluate(() => { const s = document.getElementById('storageSum298'); if (s) s.click(); });
  await p.waitForTimeout(400);
  const row = () => p.evaluate(() => {
    const card = document.getElementById('storageCard298');
    const r = card && Array.from(card.querySelectorAll('.row')).find(x => /vp-playlists\.v1/.test(x.textContent || ''));
    return r ? (r.textContent || '').replace(/\s+/g, ' ').trim() : null;
  });
  const before = await row();
  assert.ok(before, 'the card lists the playlist store: ' + JSON.stringify(before));
  const added = await p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('#favList .lib-item button')).find(x => /Add to playlist/.test(x.getAttribute('aria-label') || ''));
    if (!b) return null;
    b.click();
    return (b.getAttribute('aria-label') || '').trim();
  });
  assert.ok(added, 'the favourite row offers its add-to-playlist chip: ' + String(added));
  await p.waitForTimeout(900);
  const picked = await p.evaluate(() => {
    const el = Array.from(document.querySelectorAll('button.pl-pop-row')).find(x => /^Trip/.test((x.textContent || '').trim()));
    if (!el) return null;
    el.click();
    return (el.textContent || '').trim().slice(0, 20);
  });
  assert.ok(picked, 'the picker offers the Trip playlist');
  await p.waitForTimeout(900);
  const stored = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]')[0] || {}).items.length);
  const after = await row();
  assert.equal(stored, 41, 'the video landed in the playlist: ' + stored);
  assert.notEqual(after, before, 'and the card follows the change without a reload: before ' + before + ' after ' + after);
  assert.deepEqual(errors, []);
  console.log('PASS the storage card follows a playlist change');
}).catch(error => { console.error(error); process.exitCode = 1; });
