// Favourites had the same hole the history chip had: the play-count and rating chips named the
// next direction, so after a most-played sort the chip read "Sort: least played first" over a
// most-played list, and a reload forgot the direction while the sorted order stayed in the
// library. Both now name the order they applied, remember it, and say where the unplayed and
// unrated rows sit, which is at the end. Undo puts the name back with the order. Round 8972: only
// one of them names an order at a time - the one the list is actually in - so the reload check below
// asks for the chip that matches the order, not for both chips at once.
// Round 5655.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const mk = (id, t) => ({ id, title: t, dur: 300 });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      favs: [mk('ffffffffff1', 'Alpha one'), mk('ffffffffff2', 'Bravo two'), mk('ffffffffff3', 'Charlie three'), mk('ffffffffff4', 'Delta four')],
      hist: [], queue: [], later: [],
    }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 8, plays: 8, videos: {
      ffffffffff1: { plays: 2 }, ffffffffff2: { plays: 5 }, ffffffffff3: { plays: 1 },
    } }));
    localStorage.setItem('vp-rate.v1', JSON.stringify({ ffffffffff1: 5, ffffffffff2: 1, ffffffffff3: 3 }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(800);
  const look = () => p.evaluate(() => ({
    plays: document.getElementById('favSortPlaysBtn').textContent.trim(),
    rate: document.getElementById('favSortRateBtn323').textContent.trim(),
    order: [...document.querySelectorAll('#favList > li')].filter((li) => li.querySelector('.lib-open'))
      .map((li) => li.querySelector('.lib-open').textContent.replace(/\s+/g, ' ').trim()),
  }));
  const first = (rows) => rows.map((t) => t.split(' ')[0]);
  const click = async (id) => { await p.evaluate((i) => document.getElementById(i).click(), id); await p.waitForTimeout(600); };

  let st = await look();
  assert.deepEqual(first(st.order), ['Alpha', 'Bravo', 'Charlie', 'Delta'], 'favourites start in their saved order (' + JSON.stringify(st.order) + ')');
  assert.equal(st.plays, 'Sort by most played', 'the play-count chip offers the sort (' + st.plays + ')');
  assert.equal(st.rate, 'Sort by rating', 'and so does the rating chip (' + st.rate + ')');

  await click('favSortPlaysBtn');
  st = await look();
  assert.deepEqual(first(st.order), ['Bravo', 'Alpha', 'Charlie', 'Delta'], 'the first tap sorts most played first (' + JSON.stringify(st.order) + ')');
  assert.equal(st.plays, 'Sort: most played first', 'the chip names that order, not the next direction (' + st.plays + ')');

  await click('favSortPlaysBtn');
  st = await look();
  assert.deepEqual(first(st.order), ['Charlie', 'Alpha', 'Bravo', 'Delta'], 'the second tap sorts least played first, never played at the end (' + JSON.stringify(st.order) + ')');
  assert.equal(st.plays, 'Sort: least played first \u00b7 never played last', 'and says where the never-played row sits (' + st.plays + ')');

  // Undo puts the order and the name back together.
  await p.evaluate(() => document.querySelector('.vp-undo').click());
  await p.waitForTimeout(600);
  st = await look();
  assert.deepEqual(first(st.order), ['Bravo', 'Alpha', 'Charlie', 'Delta'], 'Undo restores the order the last tap replaced (' + JSON.stringify(st.order) + ')');
  assert.equal(st.plays, 'Sort: most played first', 'and the chip names that order again (' + st.plays + ')');

  await click('favSortRateBtn323');
  st = await look();
  assert.deepEqual(first(st.order), ['Alpha', 'Charlie', 'Bravo', 'Delta'], 'the rating chip sorts best rated first (' + JSON.stringify(st.order) + ')');
  assert.equal(st.rate, 'Sort: best rated first', 'and names that order (' + st.rate + ')');

  await click('favSortRateBtn323');
  st = await look();
  assert.deepEqual(first(st.order), ['Bravo', 'Charlie', 'Alpha', 'Delta'], 'a second tap sorts lowest rated first, unrated at the end (' + JSON.stringify(st.order) + ')');
  assert.equal(st.rate, 'Sort: lowest rated first \u00b7 unrated last', 'and says where the unrated row sits (' + st.rate + ')');

  await p.evaluate(() => document.querySelector('.vp-undo').click());
  await p.waitForTimeout(600);
  st = await look();
  assert.deepEqual(first(st.order), ['Alpha', 'Charlie', 'Bravo', 'Delta'], 'Undo restores the rating order it replaced (' + JSON.stringify(st.order) + ')');
  assert.equal(st.rate, 'Sort: best rated first', 'and the chip names that order again (' + st.rate + ')');

  // A reload keeps the order and the one chip that names it in step, and the other chip stands down.
  await p.reload(); await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(900);
  st = await look();
  assert.equal(st.plays, 'Sort by most played', 'after a reload the play-count chip stands down, because the list is not in its order (' + st.plays + ')');
  assert.equal(st.rate, 'Sort: best rated first', 'and the rating chip, whose order the list is in, still names it (' + st.rate + ')');
  assert.deepEqual(first(st.order), ['Alpha', 'Charlie', 'Bravo', 'Delta'], 'and the list is still in the last order (' + JSON.stringify(st.order) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the favourite sort chips name the order they applied');
});
