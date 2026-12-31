// Round w27 (lane w27, library search): the numbers that describe a list step aside when the view is narrowed, and are true
// when they are up.
//
// Measured on this tree first (2026-12-25, lane w27, base b0fa590). The store: Watch later holds three rows - 5 min and 10 min
// unfinished, 15 min finished (the finish known from its history row) - favourites hold three rows, 5 min and 15 min
// unfinished and 10 min finished, and history holds six rows of which four are finished.
//
//   #unwLater280   "2 unwatched · 15 min"   (the two unfinished rows and their lengths, not all three)
//   #unwFav280     "2 unwatched · 20 min"   (5 + 15 min, not the finished 10)
//   #histFinLine   "4 / 6 finished"
//
// and a line that describes the list goes quiet when the view is narrowed: typing in the search box hides all three
// (rounds 5652, 8951-8953), and a filter chip that empties the favourites list hides its badge too. "Only unwatched" on
// Watch later leaves the two unfinished rows and the badge still reads "2 unwatched · 15 min", which is the same list.
//
// A row's own `done` flag is not what "watched" means here: the app reads the history row, so a later row carrying
// done:true with no history row is still unwatched. That was this lane's first seed, and it read as a lie until the history
// row was added - so the guard seeds the history rows and says why.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const now = Date.now();
  const later = [
    { id: 'aaaaaaaaaaa', title: 'Later A', dur: 300, ts: now - 5000 },
    { id: 'bbbbbbbbbbb', title: 'Later B', dur: 600, ts: now - 4000 },
    { id: 'ccccccccccc', title: 'Later C', dur: 900, ts: now - 3000, done: true }
  ];
  const favs = [
    { id: 'ddddddddddd', title: 'Fav D', dur: 300, ts: now - 5000 },
    { id: 'eeeeeeeeeee', title: 'Fav E', dur: 900, ts: now - 4000 },
    { id: 'fffffffffff', title: 'Fav F', dur: 600, ts: now - 3000, done: true }
  ];
  const hist = [
    { id: 'ccccccccccc', title: 'Later C', dur: 900, ts: now - 4500, t: 900, done: true },
    { id: 'fffffffffff', title: 'Fav F', dur: 600, ts: now - 4300, t: 600, done: true },
    { id: 'ggggggggggg', title: 'Hist G', dur: 300, ts: now - 4000, t: 300, done: true },
    { id: 'hhhhhhhhhhh', title: 'Hist H', dur: 300, ts: now - 3000, t: 60 },
    { id: 'iiiiiiiiiii', title: 'Hist I', dur: 600, ts: now - 2000, t: 600, done: true },
    { id: 'jjjjjjjjjjj', title: 'Hist J', dur: 600, ts: now - 1000, t: 30 }
  ];
  await p.evaluate(([later, favs, hist]) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs, later, hist }));
  }, [later, favs, hist]);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
  await p.waitForTimeout(400);

  const screen = () => p.evaluate(() => {
    const line = (id) => { const e = document.getElementById(id); if (!e) return null; return { hidden: !!e.hidden, text: (e.textContent || '').replace(/\s+/g, ' ').trim() }; };
    const vis = (li) => li.getClientRects().length > 0 && li.offsetParent !== null;
    const rows = (sel) => Array.from(document.querySelectorAll(sel + ' .lib-item')).filter(vis).length;
    return { unwLater: line('unwLater280'), unwFav: line('unwFav280'), histFin: line('histFinLine'), later: rows('#laterList'), favs: rows('#favList'), hist: rows('#histList') };
  });
  const click = async (id) => { await p.evaluate((id) => { const b = document.getElementById(id); if (!b) throw new Error('no ' + id); b.click(); }, id); await p.waitForTimeout(700); return screen(); };
  const search = async (v) => { await p.evaluate((v) => { const b = document.querySelector('#libSearch'); b.value = v; b.dispatchEvent(new Event('input', { bubbles: true })); }, v); await p.waitForTimeout(800); return screen(); };

  const base = await screen();
  assert.deepEqual({ hidden: base.unwLater.hidden, text: base.unwLater.text }, { hidden: false, text: '2 unwatched · 15 min' },
    'the Watch later badge counts the unfinished rows and their lengths: ' + JSON.stringify(base.unwLater));
  assert.deepEqual({ hidden: base.unwFav.hidden, text: base.unwFav.text }, { hidden: false, text: '2 unwatched · 20 min' },
    'the favourites badge counts the unfinished rows and their lengths: ' + JSON.stringify(base.unwFav));
  assert.deepEqual({ hidden: base.histFin.hidden, text: base.histFin.text }, { hidden: false, text: '4 / 6 finished' },
    'the finished line counts the history: ' + JSON.stringify(base.histFin));
  console.log('base: ' + base.unwLater.text + ' | ' + base.unwFav.text + ' | ' + base.histFin.text);

  // A filter chip that empties a list takes its badge with it.
  const rated = await click('favRatedBtn');
  assert.equal(rated.favs, 0, 'no favourite is rated in this store, so Only rated empties the list: ' + JSON.stringify(rated));
  assert.equal(rated.unwFav.hidden, true, 'and the favourites badge steps aside over the empty list: ' + JSON.stringify(rated.unwFav));

  // "Only unwatched" leaves the unfinished rows, and the badge still describes the same list.
  await click('favRatedBtn');
  const unw = await click('laterUnwBtn');
  assert.equal(unw.later, 2, 'Only unwatched leaves the two unfinished Watch later rows: ' + JSON.stringify(unw));
  assert.equal(unw.unwLater.text, '2 unwatched · 15 min', 'and the badge still says the same, because it is the same list: ' + JSON.stringify(unw.unwLater));
  console.log('Only unwatched: ' + unw.later + ' rows, badge "' + unw.unwLater.text + '"');

  // Typing in the search box hides every line that describes a list (rounds 5652, 8951-8953).
  const typed = await search('hist');
  assert.equal(typed.unwLater.hidden, true, 'a search hides the Watch later badge: ' + JSON.stringify(typed.unwLater));
  assert.equal(typed.unwFav.hidden, true, 'and the favourites badge: ' + JSON.stringify(typed.unwFav));
  assert.equal(typed.histFin.hidden, true, 'and the finished line: ' + JSON.stringify(typed.histFin));
  console.log('search "hist": all three lines hidden');

  // Clearing the box brings them back with their own numbers.
  const cleared = await search('');
  assert.equal(cleared.unwLater.hidden, false, 'clearing the box brings the Watch later badge back: ' + JSON.stringify(cleared.unwLater));
  assert.equal(cleared.histFin.hidden, false, 'and the finished line: ' + JSON.stringify(cleared.histFin));
  console.log('cleared: ' + cleared.unwLater.text + ' | ' + cleared.histFin.text);
});
