// Watch later's play-count and rating chips named the next direction, so after a most-played sort
// the chip read "Sort: least played first" over a most-played list, and a reload forgot the
// direction while the sorted order stayed in the library. They name the order they applied now,
// say where the never-played and unrated rows sit (at the end), and Undo puts the name back with
// the order.
// Round 5657.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const mk = (id, t) => ({ id, title: t, dur: 300 });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      later: [mk('llllllllll1', 'Alpha one'), mk('llllllllll2', 'Bravo two'), mk('llllllllll3', 'Charlie three'), mk('llllllllll4', 'Delta four')],
      hist: [], favs: [], queue: [], qcur: null,
    }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 8, plays: 8, videos: {
      llllllllll1: { plays: 2 }, llllllllll2: { plays: 5 }, llllllllll3: { plays: 1 },
    } }));
    localStorage.setItem('vp-rate.v1', JSON.stringify({ llllllllll1: 5, llllllllll2: 1, llllllllll3: 3 }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(800);
  const look = () => p.evaluate(() => ({
    plays: document.getElementById('laterSortPlaysBtn').textContent.trim(),
    rate: document.getElementById('laterSortRateBtn').textContent.trim(),
    playsAria: document.getElementById('laterSortPlaysBtn').getAttribute('aria-label'),
    rateAria: document.getElementById('laterSortRateBtn').getAttribute('aria-label'),
    order: [...document.querySelectorAll('#laterList > li')].filter((li) => li.querySelector('.lib-open'))
      .map((li) => li.querySelector('.lib-open').textContent.replace(/\s+/g, ' ').trim()),
  }));
  const first = (rows) => rows.map((t) => t.split(' ')[0]);
  const click = async (id) => { await p.evaluate((i) => document.getElementById(i).click(), id); await p.waitForTimeout(600); };

  let st = await look();
  assert.deepEqual(first(st.order), ['Alpha', 'Bravo', 'Charlie', 'Delta'], 'Watch later starts in add order (' + JSON.stringify(st.order) + ')');
  assert.equal(st.plays, 'Sort by most played', 'the play-count chip offers the sort (' + st.plays + ')');
  assert.equal(st.rate, 'Sort by rating', 'and so does the rating chip (' + st.rate + ')');

  await click('laterSortPlaysBtn');
  st = await look();
  assert.deepEqual(first(st.order), ['Bravo', 'Alpha', 'Charlie', 'Delta'], 'the first tap sorts most played first (' + JSON.stringify(st.order) + ')');
  assert.equal(st.plays, 'Sort: most played first', 'the chip names that order, not the next direction (' + st.plays + ')');
  assert.ok(/Sort Watch later by play count/.test(st.playsAria) && !/least played/.test(st.playsAria), 'and the accessible name carries no direction it may not be in (' + st.playsAria + ')');

  await click('laterSortPlaysBtn');
  st = await look();
  assert.deepEqual(first(st.order), ['Charlie', 'Alpha', 'Bravo', 'Delta'], 'the second tap sorts least played first, never played at the end (' + JSON.stringify(st.order) + ')');
  assert.equal(st.plays, 'Sort: least played first \u00b7 never played last', 'and says where the never-played row sits (' + st.plays + ')');

  await p.evaluate(() => document.querySelector('.vp-undo').click());
  await p.waitForTimeout(600);
  st = await look();
  assert.deepEqual(first(st.order), ['Bravo', 'Alpha', 'Charlie', 'Delta'], 'Undo restores the order the last tap replaced (' + JSON.stringify(st.order) + ')');
  assert.equal(st.plays, 'Sort: most played first', 'and the chip names that order again (' + st.plays + ')');

  await click('laterSortRateBtn');
  st = await look();
  assert.deepEqual(first(st.order), ['Alpha', 'Charlie', 'Bravo', 'Delta'], 'the rating chip sorts best rated first (' + JSON.stringify(st.order) + ')');
  assert.equal(st.rate, 'Sort: best rated first', 'and names that order (' + st.rate + ')');
  assert.ok(/Sort Watch later by rating/.test(st.rateAria) && !/lowest/.test(st.rateAria), 'and its accessible name carries no direction (' + st.rateAria + ')');

  await click('laterSortRateBtn');
  st = await look();
  assert.deepEqual(first(st.order), ['Bravo', 'Charlie', 'Alpha', 'Delta'], 'a second tap sorts lowest rated first, unrated at the end (' + JSON.stringify(st.order) + ')');
  assert.equal(st.rate, 'Sort: lowest rated first \u00b7 unrated last', 'and says where the unrated row sits (' + st.rate + ')');

  await p.evaluate(() => document.querySelector('.vp-undo').click());
  await p.waitForTimeout(600);
  st = await look();
  assert.deepEqual(first(st.order), ['Alpha', 'Charlie', 'Bravo', 'Delta'], 'Undo restores the rating order it replaced (' + JSON.stringify(st.order) + ')');
  assert.equal(st.rate, 'Sort: best rated first', 'and the chip names that order again (' + st.rate + ')');

  await p.reload(); await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(900);
  st = await look();
  assert.equal(st.plays, 'Sort: most played first', 'after a reload the play-count chip still names its order (' + st.plays + ')');
  assert.equal(st.rate, 'Sort: best rated first', 'and the rating chip names its order (' + st.rate + ')');
  assert.deepEqual(first(st.order), ['Alpha', 'Charlie', 'Bravo', 'Delta'], 'and the list is still in the last order (' + JSON.stringify(st.order) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the Watch later sort chips name the order they applied');
});
