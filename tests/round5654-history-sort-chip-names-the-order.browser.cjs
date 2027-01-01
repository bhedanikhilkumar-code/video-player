// The Recently watched "most played" chip named the next direction, not the order it applied -
// after a most-played sort it read "Sort: least played first" over a most-played list - and a
// reload forgot the direction while the sorted order stayed in the library. It names what it
// sorted now, remembered like the queue's chips and the cards', and Undo puts the name back with
// the order. Least played first also says "never played last", because those rows keep their place
// at the end rather than sorting in at zero plays.
// Round 5654.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, ago) => ({ id, title: t, ts: now - ago, dur: 300 });
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 8, plays: 8, videos: {
      hhhhhhhhhh2: { plays: 5 }, hhhhhhhhhh3: { plays: 2 }, hhhhhhhhhh1: { plays: 1 },
    } }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [mk('hhhhhhhhhh1', 'Alpha one', 1000), mk('hhhhhhhhhh2', 'Bravo two', 2000),
             mk('hhhhhhhhhh3', 'Charlie three', 3000), mk('hhhhhhhhhh4', 'Delta four', 4000)],
      queue: [], later: [], favs: [],
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(800);
  const look = () => p.evaluate(() => ({
    label: document.getElementById('histSortPlaysBtn').textContent.trim(),
    aria: document.getElementById('histSortPlaysBtn').getAttribute('aria-label'),
    order: [...document.querySelectorAll('#histList > li')].filter((li) => li.querySelector('.lib-open'))
      .map((li) => li.querySelector('.lib-open').textContent.replace(/\s+/g, ' ').trim()),
  }));
  const first = (rows) => rows.map((t) => t.split(' ')[0]);

  let st = await look();
  assert.deepEqual(first(st.order), ['Alpha', 'Bravo', 'Charlie', 'Delta'], 'history starts in the order it was watched (' + JSON.stringify(st.order) + ')');
  assert.equal(st.label, 'Sort by most played', 'unsorted, the chip offers the sort (' + st.label + ')');

  await p.evaluate(() => document.getElementById('histSortPlaysBtn').click());
  await p.waitForTimeout(700);
  st = await look();
  assert.deepEqual(first(st.order), ['Bravo', 'Charlie', 'Alpha', 'Delta'], 'the first tap sorts most played first, never-played at the end (' + JSON.stringify(st.order) + ')');
  assert.equal(st.label, 'Sort: most played first', 'and the chip names that order, not the next direction (' + st.label + ')');
  assert.ok(/most played first/.test(st.aria) && !/least played first/.test(st.aria), 'the accessible name says the same (' + st.aria + ')');

  await p.evaluate(() => document.getElementById('histSortPlaysBtn').click());
  await p.waitForTimeout(700);
  st = await look();
  assert.deepEqual(first(st.order), ['Alpha', 'Charlie', 'Bravo', 'Delta'], 'the second tap sorts least played first (' + JSON.stringify(st.order) + ')');
  assert.equal(st.label, 'Sort: least played first \u00b7 never played last', 'and the chip names that order, and says where the never-played rows sit (' + st.label + ')');
  assert.equal(st.order[st.order.length - 1].split(' ')[0], 'Delta', 'the never-played row really is last, as the chip says (' + JSON.stringify(st.order) + ')');
  assert.ok(/least played first/.test(st.aria), 'the accessible name follows it (' + st.aria + ')');

  // Undo puts the order and the name back together.
  await p.evaluate(() => document.querySelector('.vp-undo').click());
  await p.waitForTimeout(700);
  st = await look();
  assert.deepEqual(first(st.order), ['Bravo', 'Charlie', 'Alpha', 'Delta'], 'Undo restores the order the last tap replaced (' + JSON.stringify(st.order) + ')');
  assert.equal(st.label, 'Sort: most played first', 'and the chip names that order again (' + st.label + ')');

  // A reload keeps the chip and the order in step.
  await p.reload(); await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(900);
  st = await look();
  assert.equal(st.label, 'Sort: most played first', 'after a reload the chip still names the order (' + st.label + ')');
  assert.deepEqual(first(st.order), ['Bravo', 'Charlie', 'Alpha', 'Delta'], 'and the list is still in it (' + JSON.stringify(st.order) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the Recently watched sort chip names the order it applied');
});
