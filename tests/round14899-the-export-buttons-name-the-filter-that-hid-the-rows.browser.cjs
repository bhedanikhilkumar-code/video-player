// Round 14899 (w11): the text-file and .m3u exports name the filter that hid the rows.
//
// Five export paths answer a search that emptied their card, and none of them was guarded: Favourites' and Watch later's
// "Save as text file" say which list the filters emptied, and the three "Save as .m3u" chips say the same in one sentence
// for every list. The copy buttons got a guard in round 14712; these five paths, fixed in rounds 7364, 7367, 7372 and
// 5643, had none, so a later edit could put "No favourites yet" back over a full store and nothing would go red.
//
// History's own text-file export is NOT in this guard: on this base it still builds from histView() without the search,
// so a search that hides every row saves the hidden rows and says "History saved as a text file". That is a defect with
// its own round; this guard covers the five paths that read the card.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const favs = [{ id: 'vid99000001', title: 'Fav one', at: Date.now() }];
  const later = [{ id: 'vid99000002', title: 'Later one', at: Date.now() }];
  const hist = [{ id: 'vid99000003', title: 'Seen one', ts: Date.now() }, { id: 'vid99000004', title: 'Seen two', ts: Date.now() - 60000 }];
  const hook = () => {
    var orig = URL.createObjectURL;
    URL.createObjectURL = function (b) { window.__blob = b; return orig.call(URL, b); };
  };
  await p.evaluate((D) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: D.f, later: D.l, hist: D.h }));
  }, { f: favs, l: later, h: hist });
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1300);
  await p.evaluate(hook);
  await p.fill('#libSearch', 'zzz');
  await p.waitForTimeout(500);
  const state = await p.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    const shown = (sel) => Array.prototype.filter.call(document.querySelectorAll(sel), (li) => li.style.display !== 'none').length;
    return { favs: (d.favs || []).length, later: (d.later || []).length, hist: (d.hist || []).length,
             favRows: shown('#favList li[data-vid]'), histRows: shown('#histList li[data-vid]') };
  });
  assert.deepEqual(state, { favs: 1, later: 1, hist: 2, favRows: 0, histRows: 0 },
    'the stores still hold rows and the search hides all of them, got: ' + JSON.stringify(state));
  const press = async (id) => {
    await p.evaluate((bid) => {
      const t = document.getElementById('vpToast'); if (t) t.textContent = '';
      const e = document.getElementById('libError'); if (e) { e.textContent = ''; e.hidden = true; }
      window.__blob = null;
      try { if (window.vpExpandSection) window.vpExpandSection('library'); } catch (err) {}
      const b = document.getElementById(bid);
      const d = b && b.closest('details'); if (d) d.open = true;
      if (b) b.click();
    }, id);
    await p.waitForTimeout(700);
    return p.evaluate(() => {
      const t = document.getElementById('vpToast');
      const e = document.getElementById('libError');
      return { toast: t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '',
               err: e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : '',
               file: !!window.__blob };
    });
  };
  const cases = [
    ['favTxtBtn', 'toast', 'Nothing to save - the filters hide every video in Favourites.'],
    ['laterTxtBtn', 'toast', 'Nothing to save - the filters hide every video in Watch later.'],
    ['favM3uBtn330', 'err', 'The filters hide every video - nothing to save.'],
    ['laterM3uBtn330', 'err', 'The filters hide every video - nothing to save.'],
    ['histM3uBtn330', 'err', 'The filters hide every video - nothing to save.']
  ];
  for (const [id, where, want] of cases) {
    const said = await press(id);
    assert.equal(said[where], want, id + ': the refusal names the filter, got: ' + JSON.stringify(said));
    assert.equal(said.file, false, id + ': no file is written over rows the card is hiding, got: ' + JSON.stringify(said));
  }
  console.log('PASS round 14899: the five export paths name the filter that hid the rows');
});
