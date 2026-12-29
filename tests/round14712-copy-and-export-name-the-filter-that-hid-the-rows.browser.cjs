// Round 14712 (w11): a copy or export a search emptied does not say the list is empty.
//
// Favourites, Watch later, History and Continue watching each copy through copyLibList, and Favourites and Watch later also
// become playlists through libToPlaylist. With a search on, every one of those lists comes back empty and each helper said
// the list itself was empty ("No favourites yet. Load a video and tap Add to favourites.", "Nothing to save yet.") over a
// store that still held rows. The queue's paths were fixed in rounds 14693 and 14699; the helpers are fixed here, once, for
// every button that goes through them.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const favs = [{ id: 'vid96000001', title: 'Fav one', at: Date.now() }, { id: 'vid96000002', title: 'Fav two', at: Date.now() }, { id: 'vid96000003', title: 'Fav three', at: Date.now() }];
  const later = [{ id: 'vid96000004', title: 'Later one', at: Date.now() }, { id: 'vid96000005', title: 'Later two', at: Date.now() }];
  const hist = [{ id: 'vid96000006', title: 'Seen one', at: Date.now() }, { id: 'vid96000007', title: 'Seen two', at: Date.now() }];
  await p.evaluate((D) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: D.f, later: D.l, hist: D.h }));
  }, { f: favs, l: later, h: hist });
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1200);
  const seeded = await p.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { f: (d.favs || []).length, l: (d.later || []).length, h: (d.hist || []).length };
  });
  assert.equal(seeded.f, 3, 'the seeded favourites are still in the store, got: ' + JSON.stringify(seeded));
  await p.fill('#libSearch', 'zzz');
  await p.waitForTimeout(400);
  const copyCases = [
    ['favCopyBtn', 'favourites'],
    ['laterCopyBtn', 'watch later'],
    ['histCopyBtn', 'history']
  ];
  for (const [id, name] of copyCases) {
    await p.evaluate((bid) => {
      const e = document.getElementById('libError');
      if (e) { e.textContent = ''; e.hidden = true; }
      try { if (window.vpExpandSection) window.vpExpandSection('library'); } catch (err) {}
      const b = document.getElementById(bid);
      const d = b && b.closest('details'); if (d) d.open = true;
      if (b) b.click();
    }, id);
    await p.waitForTimeout(400);
    const said = await p.evaluate(() => { const e = document.getElementById('libError'); return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : ''; });
    assert.ok(/filters hide/.test(said), name + ': the refusal names the filter, got: ' + JSON.stringify(said));
  }
  for (const id of ['favPlBtn', 'laterPlBtn']) {
    await p.evaluate((bid) => {
      const t = document.getElementById('vpToast'); if (t) t.textContent = '';
      try { if (window.vpExpandSection) window.vpExpandSection('library'); } catch (err) {}
      const b = document.getElementById(bid);
      const d = b && b.closest('details'); if (d) d.open = true;
      if (b) b.click();
    }, id);
    await p.waitForTimeout(500);
    const said = await p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : ''; });
    assert.ok(/filters hide/.test(said), id + ': the refusal names the filter, got: ' + JSON.stringify(said));
  }
  console.log('PASS round 14712: copy and export name the filter that hid the rows');
});
