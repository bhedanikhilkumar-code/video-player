// Round 8984: the heading's unwatched badge counted the library, not the list under it. With Hide
// shorts on, Favourites showed one row and the heading still read "3 unwatched · 11 min", a count and
// a time for two rows that were not on screen.
//
// The rule this round settles (lane notes): a count may keep a scope wider than the screen only when
// its own words name that scope. The history finished line reads "2 / 4 finished" and names history,
// so a chip filter keeps its whole-history count (round 7570, 8951). This badge reads "3 unwatched"
// and its aria-label says "in this list", so its words claim the list and it follows the rows on
// screen. The search case is untouched: both badges step aside while the box has text (round 5652).
const assert = require('node:assert/strict');

const mk = (k, t, d) => ({ id: ('f' + String(k).padStart(4, '0') + 'abcdefghij').slice(0, 11), title: t, dur: d, ts: Date.now() - k * 60000 });

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate((lib) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, { queue: [], hist: [], favs: [mk(1, 'alpha one', 30), mk(2, 'alpha two', 30), mk(3, 'bravo long', 600)], later: [mk(4, 'charlie short', 30), mk(5, 'delta long', 600)] });
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1500);

  const state = () => p.evaluate(() => {
    const txt = (el) => (el && !el.hidden && el.getBoundingClientRect().height > 0 ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '');
    const rows = (sel) => [...document.querySelectorAll(sel + ' li.lib-item')].filter((li) => li.getBoundingClientRect().height > 0).length;
    return { favBadge: txt(document.getElementById('unwFav280')), laterBadge: txt(document.getElementById('unwLater280')), favRows: rows('#favList'), laterRows: rows('#laterList') };
  });
  const click = async (sel) => {
    await p.evaluate((s) => { const b = document.querySelector(s); if (b) b.click(); }, sel);
    await p.waitForTimeout(900);
  };

  // 1. No chip: the badge counts the whole list, and that is what is on screen.
  let s = await state();
  assert.equal(s.favRows, 3, 'no chip: three favourites on screen (' + s.favRows + ')');
  assert.equal(s.favBadge, '3 unwatched · 11 min', 'no chip: the badge counts all three (' + s.favBadge + ')');
  assert.equal(s.laterRows, 2, 'no chip: two Watch later rows (' + s.laterRows + ')');
  // Round 9756 (w2): the two Watch later rows are 30 s + 600 s = 630 s, and round 9043 made the shared watch-time
  // formatter floor its minutes (a day of 59:31 must not read "1 hr" beside a goal line saying "59 min"). This
  // expectation still carried the old round-half-up figure, so it was the test that was stale, not the badge.
  assert.equal(s.laterBadge, '2 unwatched · 10 min', 'no chip: the Watch later badge counts both, floored to whole minutes (' + s.laterBadge + ')');

  // 2. Hide shorts in favourites: one row on screen, so one row in the badge and its own time.
  await click('#favShortsBtn');
  s = await state();
  assert.equal(s.favRows, 1, 'Hide shorts: one favourite left (' + s.favRows + ')');
  assert.equal(s.favBadge, '1 unwatched · 10 min', 'Hide shorts: the badge counts the row on screen, not the two it hid (' + s.favBadge + ')');

  // 3. The same chip in Watch later.
  await click('#laterShortsBtn330');
  s = await state();
  assert.equal(s.laterRows, 1, 'Watch later Hide shorts: one row left (' + s.laterRows + ')');
  assert.equal(s.laterBadge, '1 unwatched · 10 min', 'Watch later Hide shorts: the badge counts the row on screen (' + s.laterBadge + ')');

  // 4. Chip off again: the badge goes back to the whole list.
  await click('#favShortsBtn');
  await click('#laterShortsBtn330');
  s = await state();
  assert.equal(s.favBadge, '3 unwatched · 11 min', 'chip off: the whole list is back in the badge (' + s.favBadge + ')');
  assert.equal(s.laterBadge, '2 unwatched · 10 min', 'chip off: and in Watch later, still floored (' + s.laterBadge + ')');

  // 5. The search still steps the badge aside (round 5652), so the two counts never disagree there.
  await p.evaluate(() => { const b = document.getElementById('libSearch'); b.value = 'alpha'; b.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.waitForTimeout(900);
  s = await state();
  assert.equal(s.favBadge, '', 'a search: the badge steps aside (' + s.favBadge + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the unwatched badge counts the rows on screen, not the library behind a filter chip');
}).catch((e) => { console.error(e); process.exitCode = 1; });
