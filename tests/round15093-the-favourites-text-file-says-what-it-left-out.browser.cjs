// Round 15093 (w11): the favourites text-file export says the list was saved while the search narrowed it.
//
// Favourites' "Save as text file" builds its file from the rows on screen (rounds 5643 and 7367) and then says "Favourites
// saved as a text file" whatever it saved. Its siblings say what they left out: Watch later's text file and all three .m3u
// chips append "1 of 3 videos - your search and filters narrow the file." So a search that matched one of three favourites
// downloaded a one-video file described as the list.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const favs = [{ id: 'vid99160001', title: 'Alpha one', at: Date.now() },
                { id: 'vid99160002', title: 'Beta two', at: Date.now() },
                { id: 'vid99160003', title: 'Gamma three', at: Date.now() }];
  const seed = async () => {
    await p.evaluate((F) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: F, later: [], hist: [] }));
    }, favs);
    await p.reload({ waitUntil: 'load' });
    await p.waitForTimeout(1400);
    await p.evaluate(() => { var o = URL.createObjectURL; URL.createObjectURL = function (b) { window.__blob = b; return o.call(URL, b); }; });
  };
  const press = async (search) => {
    await seed();
    if (search) { await p.fill('#libSearch', search); await p.waitForTimeout(700); }
    await p.evaluate(() => {
      const t = document.getElementById('vpToast'); if (t) t.textContent = '';
      window.__blob = null;
      try { if (window.vpExpandSection) window.vpExpandSection('library'); } catch (e) {}
      const b = document.getElementById('favTxtBtn');
      const d = b && b.closest('details'); if (d) d.open = true;
      if (b) b.click();
    });
    await p.waitForTimeout(1300);
    return p.evaluate(async () => {
      const t = document.getElementById('vpToast');
      let f = null; if (window.__blob) { try { f = await window.__blob.text(); } catch (x) { f = 'ERR'; } }
      return { toast: t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '',
               entries: f ? (f.match(/https:\/\//g) || []).length : null };
    });
  };
  // 1. a search that matches one of three: the file holds one, and the sentence says so
  const narrowed = await press('alpha');
  assert.equal(narrowed.entries, 1, 'the file holds the one row on screen, got: ' + JSON.stringify(narrowed));
  assert.equal(narrowed.toast, 'Favourites saved as a text file 1 of 3 videos - your search and filters narrow the file.',
    'the sentence says what it left out, got: ' + JSON.stringify(narrowed));
  // 2. nothing hidden: the plain sentence, and all three rows
  const whole = await press(null);
  assert.equal(whole.entries, 3, 'with no search the file holds all three, got: ' + JSON.stringify(whole));
  assert.equal(whole.toast, 'Favourites saved as a text file', 'and the plain sentence, got: ' + JSON.stringify(whole));
  console.log('PASS round 15093: the favourites text file says what the search left out');
});
