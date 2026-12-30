// Round 8987: the Mix and Reverse chips on Favourites and Watch later set the list back to its default
// sort mode, which is labelled "Sort: Newest", and then shuffled or reversed the rows underneath it. After
// Reverse the list read "Sort: Newest" over an oldest-first list; after Mix over a shuffled one. Round 8973
// settled that this chip names the order the list is in.
//
// The rule from the lane: existing vocabulary first. Reverse really does leave the list oldest first, and
// "Sort: Oldest" is a label these lists already had, so Reverse lands there. Mix has no existing name, so
// it gets one: "Sort: Mixed", following the queue's own "order mixed" wording. Favourites gains the Oldest
// mode its cycle did not have - that is the one place this round changes what the cycle does, and the test
// walks the whole cycle to prove every mode it reached before is still there, in order, plus Oldest.
const assert = require('node:assert/strict');

const row = (k, t, d, pre, age) => ({ id: ((pre || 'f') + String(k).padStart(4, '0') + 'abcdefghij').slice(0, 11), title: t, dur: d, ts: Date.now() - (age || k) * 60000 });

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate((lib) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, { queue: [], hist: [],
       favs: [row(1, 'zulu first', 600, 'f', 1), row(2, 'alpha second', 300, 'f', 2), row(3, 'mike third', 120, 'f', 3)],
       later: [row(1, 'zulu first', 600, 'l', 1), row(2, 'alpha second', 300, 'l', 2), row(3, 'mike third', 120, 'l', 3)] });
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1500);

  const state = () => p.evaluate(() => {
    const order = (sel) => [...document.querySelectorAll(sel + ' li.lib-item')].filter((li) => li.getBoundingClientRect().height > 0).map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim().split(' ')[0]);
    const chip = (id) => { const b = document.getElementById(id); return b ? (b.textContent || '').trim() : '(none)'; };
    return { favChip: chip('favSortBtn'), favOrder: order('#favList'), laterChip: chip('lhLaterSortBtn'), laterOrder: order('#laterList') };
  });
  const click = async (id) => { await p.evaluate((x) => { const b = document.getElementById(x); if (b) b.click(); }, id); await p.waitForTimeout(900); };

  // 1. Reverse: the list really is oldest first, and the chip says so.
  await click('favRevBtn317');
  let s = await state();
  assert.deepEqual(s.favOrder, ['mike', 'alpha', 'zulu'], 'Favourites reversed: oldest first (' + s.favOrder.join(',') + ')');
  assert.equal(s.favChip, 'Sort: Oldest', 'Favourites reversed: the chip names the order it is in (' + s.favChip + ')');

  // 2. Mix: shuffled, and the chip says that instead of claiming Newest.
  await click('favMixBtn317');
  s = await state();
  assert.equal(s.favChip, 'Sort: Mixed', 'Favourites mixed: the chip names the mixed order (' + s.favChip + ')');

  // 3. From Mixed the cycle goes back to a named order, and the whole cycle still reaches every mode.
  const seen = [];
  for (let i = 0; i < 7; i++) { await click('favSortBtn'); seen.push((await state()).favChip); }
  assert.deepEqual(seen.slice(0, 6), ['Sort: Newest', 'Sort: A to Z', 'Sort: Top rated', 'Sort: Shortest', 'Sort: Longest', 'Sort: Oldest'],
    'the cycle from Mixed: Newest, A to Z, Top rated, Shortest, Longest, Oldest (' + seen.join(' > ') + ')');
  assert.equal(seen[6], 'Sort: Newest', 'and it comes back round to Newest (' + seen[6] + ')');

  // 4. The same two operations in Watch later.
  await click('laterRevBtn317');
  s = await state();
  assert.deepEqual(s.laterOrder, ['mike', 'alpha', 'zulu'], 'Watch later reversed: oldest first (' + s.laterOrder.join(',') + ')');
  assert.equal(s.laterChip, 'Sort: Oldest', 'Watch later reversed: the chip names the order it is in (' + s.laterChip + ')');
  await click('laterMixBtn317');
  s = await state();
  assert.equal(s.laterChip, 'Sort: Mixed', 'Watch later mixed: the chip names the mixed order (' + s.laterChip + ')');

  assert.deepEqual(errors, []);
  console.log('PASS Mix and Reverse leave a sort label that is true, using the names the lists already had');
}).catch((e) => { console.error(e); process.exitCode = 1; });
