// The length-sort chip toggled a private flag and named the next direction, so it read "Sort:
// longest first" over a shortest-first list, and a reload forgot the chip entirely while the list
// stayed sorted - the next tap re-sorted the same way. It names the order it applied now, the way
// the playlist sort chip names its mode, and that order rides prefs.
// Round 5645.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, dur) => ({ id, title: t, dur: dur, ts: now - 10 });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [],
      later: [mk('llllllllll1', 'Later mid', 600), mk('llllllllll2', 'Later short', 30), mk('llllllllll3', 'Later long', 900)],
      favs: [mk('ffffffffff1', 'Fav mid', 600), mk('ffffffffff2', 'Fav short', 30), mk('ffffffffff3', 'Fav long', 900)],
      hist: [],
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(800);
  const look = () => p.evaluate(() => ({
    favLabel: document.getElementById('favSortLenBtn').textContent.trim(),
    laterLabel: document.getElementById('laterSortLenBtn').textContent.trim(),
    favs: [...document.querySelectorAll('#favList > li')].filter((li) => li.checkVisibility()).map((li) => (li.querySelector('.lib-open') || li).textContent.replace(/\s+/g, ' ').trim().split(' ')[0] + ' ' + (li.querySelector('.lib-open') || li).textContent.replace(/\s+/g, ' ').trim().split(' ')[1]),
    later: [...document.querySelectorAll('#laterList > li')].filter((li) => li.checkVisibility()).map((li) => (li.querySelector('.lib-open') || li).textContent.replace(/\s+/g, ' ').trim().slice(0, 12)),
  }));
  const titles = (rows) => rows.map((t) => t.replace(/\s+/g, ' ').trim().slice(0, 11));

  let st = await look();
  assert.equal(st.favLabel, 'Sort by length', 'unsorted, the chip offers the sort (' + st.favLabel + ')');

  // First tap: shortest first, and the chip says so.
  await p.evaluate(() => document.getElementById('favSortLenBtn').click());
  await p.waitForTimeout(700);
  st = await look();
  assert.deepEqual(titles(st.favs), ['Fav short', 'Fav mid', 'Fav long'], 'the first tap sorts shortest first (' + JSON.stringify(st.favs) + ')');
  assert.equal(st.favLabel, 'Sort: shortest first', 'and the chip names that order (' + st.favLabel + ')');

  // Second tap: longest first, and the chip says so.
  await p.evaluate(() => document.getElementById('favSortLenBtn').click());
  await p.waitForTimeout(700);
  st = await look();
  assert.deepEqual(titles(st.favs), ['Fav long', 'Fav mid', 'Fav short'], 'the second tap sorts longest first (' + JSON.stringify(st.favs) + ')');
  assert.equal(st.favLabel, 'Sort: longest first', 'and the chip names that order (' + st.favLabel + ')');

  // Watch later behaves the same way.
  await p.evaluate(() => document.getElementById('laterSortLenBtn').click());
  await p.waitForTimeout(700);
  st = await look();
  assert.ok(/^Later short/.test(st.later[0]) && /^Later mid/.test(st.later[1]) && /^Later long/.test(st.later[2]), 'Watch later sorts shortest first (' + JSON.stringify(st.later) + ')');
  assert.equal(st.laterLabel, 'Sort: shortest first', 'and its chip names that order (' + st.laterLabel + ')');

  // The order survives a reload, so the chip still names it.
  await p.reload(); await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(900);
  st = await look();
  assert.equal(st.favLabel, 'Sort: longest first', 'after a reload the favourites chip still names the order on screen (' + st.favLabel + ')');
  assert.deepEqual(titles(st.favs), ['Fav long', 'Fav mid', 'Fav short'], 'and the list is still in it (' + JSON.stringify(st.favs) + ')');
  assert.equal(st.laterLabel, 'Sort: shortest first', 'the Watch later chip too (' + st.laterLabel + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the length sort chip names the order it applied');
});
