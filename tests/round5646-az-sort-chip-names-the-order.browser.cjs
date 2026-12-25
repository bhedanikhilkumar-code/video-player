// The A-Z chips had the bug round 5645 fixed on the length chips: they named the next direction,
// so the chip read "Sort: Z to A" over an A-to-Z list, and a reload forgot the chip entirely while
// the list stayed sorted. They name the order they applied now, and it is remembered.
// Round 5646.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t) => ({ id, title: t, dur: 600, ts: now - 10 });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [],
      later: [mk('llllllllll1', 'Zebra later'), mk('llllllllll2', 'Apple later'), mk('llllllllll3', 'Mango later')],
      favs: [mk('ffffffffff1', 'Zebra talk'), mk('ffffffffff2', 'Apple song'), mk('ffffffffff3', 'Mango mix')],
      hist: [],
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(800);
  const look = () => p.evaluate(() => ({
    favLabel: document.getElementById('favSortAzBtn').textContent.trim(),
    laterLabel: document.getElementById('laterSortAzBtn').textContent.trim(),
    favs: [...document.querySelectorAll('#favList > li')].filter((li) => li.checkVisibility()).map((li) => (li.querySelector('.lib-open') || li).textContent.replace(/\s+/g, ' ').trim()),
    later: [...document.querySelectorAll('#laterList > li')].filter((li) => li.checkVisibility()).map((li) => (li.querySelector('.lib-open') || li).textContent.replace(/\s+/g, ' ').trim()),
  }));
  const first = (rows) => rows.map((t) => t.split(' ')[0]);

  let st = await look();
  assert.equal(st.favLabel, 'Sort A to Z', 'unsorted, the chip offers the sort (' + st.favLabel + ')');

  await p.evaluate(() => document.getElementById('favSortAzBtn').click());
  await p.waitForTimeout(600);
  st = await look();
  assert.deepEqual(first(st.favs), ['Apple', 'Mango', 'Zebra'], 'the first tap sorts A to Z (' + JSON.stringify(st.favs) + ')');
  assert.equal(st.favLabel, 'Sort: A to Z', 'and the chip names that order (' + st.favLabel + ')');

  await p.evaluate(() => document.getElementById('favSortAzBtn').click());
  await p.waitForTimeout(600);
  st = await look();
  assert.deepEqual(first(st.favs), ['Zebra', 'Mango', 'Apple'], 'the second tap sorts Z to A (' + JSON.stringify(st.favs) + ')');
  assert.equal(st.favLabel, 'Sort: Z to A', 'and the chip names that order (' + st.favLabel + ')');

  // Watch later: same chip, and Undo puts the chip back with the list.
  await p.evaluate(() => document.getElementById('laterSortAzBtn').click());
  await p.waitForTimeout(600);
  st = await look();
  assert.deepEqual(first(st.later), ['Apple', 'Mango', 'Zebra'], 'Watch later sorts A to Z (' + JSON.stringify(st.later) + ')');
  assert.equal(st.laterLabel, 'Sort: A to Z', 'and its chip names that order (' + st.laterLabel + ')');
  await p.evaluate(() => document.querySelector('.vp-undo').click());
  await p.waitForTimeout(600);
  st = await look();
  assert.deepEqual(first(st.later), ['Zebra', 'Apple', 'Mango'], 'Undo restores the old order (' + JSON.stringify(st.later) + ')');
  assert.equal(st.laterLabel, 'Sort A to Z', 'and the chip goes back to offering the sort (' + st.laterLabel + ')');

  // The order survives a reload, so the chip still names it.
  await p.reload(); await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(900);
  st = await look();
  assert.equal(st.favLabel, 'Sort: Z to A', 'after a reload the favourites chip still names the order on screen (' + st.favLabel + ')');
  assert.deepEqual(first(st.favs), ['Zebra', 'Mango', 'Apple'], 'and the list is still in it (' + JSON.stringify(st.favs) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the A-Z sort chip names the order it applied');
});
