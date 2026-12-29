// The library search box filters every list, the Queue included, but the queue's own
// Filter box (round 297) re-applies its verdict to every queue row after every render
// and, with its own box empty, it clears the row's display - so the Queue's search
// matches came back the moment anything re-rendered the lists (sorting Favourites,
// removing a favourite, adding to a queue). The summary line still said "Queue 1"
// while the queue showed rows that did not match. Both filters now record their
// verdict on the row and each respects the other, in either order.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t) => ({ id, title: t, ts: now - Math.floor(Math.random() * 1e6) });
    const L = {
      queue: [mk('aaaaaaaaaa1', 'Queue Alpha'), mk('aaaaaaaaaa2', 'Queue Beta'), mk('aaaaaaaaaa3', 'Queue Gamma')],
      favs: [mk('bbbbbbbbb01', 'Zebra song'), mk('bbbbbbbbb02', 'Alpha tune'), mk('bbbbbbbbb03', 'Mango mix'), mk('bbbbbbbbb04', 'Beta beats'), mk('bbbbbbbbb05', 'Yak yak'), mk('bbbbbbbbb06', 'alpha lower')],
      later: [mk('ccccccccc01', 'Later Alpha'), mk('ccccccccc02', 'Later Beta')],
      hist: [mk('ddddddddd01', 'Hist Alpha'), mk('ddddddddd02', 'Hist Beta'), mk('ddddddddd03', 'Hist Gamma'), mk('ddddddddd04', 'Hist Delta')]
    };
    localStorage.setItem('vp-library.v1', JSON.stringify(L));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(300);
  const shown = () => p.evaluate(() => [...document.getElementById('queueList').children]
    .filter(li => li.style.display !== 'none' && !li.querySelector('.lib-empty'))
    .map(li => (li.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 10)));
  const msg = () => p.evaluate(() => document.getElementById('libSearchMsg').textContent);

  await p.fill('#libSearch', 'alpha');
  await p.waitForTimeout(300);
  const first = await shown();
  assert.deepEqual(first, ['Queue Alph'], 'the queue search shows only the matching row before any re-render (' + JSON.stringify(first) + ')');

  // Anything that re-renders the lists: sorting the favourites is the everyday one.
  await p.evaluate(() => document.getElementById('favSortBtn').click());
  await p.waitForTimeout(400);
  const afterSort = await shown();
  assert.deepEqual(afterSort, ['Queue Alph'], 'sorting Favourites keeps the queue search filter, so the queue still shows only its match (' + JSON.stringify(afterSort) + ')');
  const m = await msg();
  assert.match(m, /Queue 1/, 'the summary still counts one queue match (' + m + ')');

  // The queue's own Filter box must still narrow the queue, and the two must compose.
  await p.fill('#libSearch', '');
  await p.waitForTimeout(250);
  await p.fill('#qFilter297', 'beta');
  await p.waitForTimeout(250);
  const qf = await shown();
  assert.deepEqual(qf, ['Queue Beta'], 'the queue Filter box on its own shows just the row it matches (' + JSON.stringify(qf) + ')');
  await p.fill('#libSearch', 'alpha');
  await p.waitForTimeout(300);
  const both = await shown();
  assert.deepEqual(both, [], 'with the search box on "alpha" and the queue Filter on "beta" no queue row is shown, because no row matches both (' + JSON.stringify(both) + ')');
  await p.fill('#qFilter297', '');
  await p.waitForTimeout(250);
  const searchOnly = await shown();
  assert.deepEqual(searchOnly, ['Queue Alph'], 'clearing the queue Filter brings back the search matches (' + JSON.stringify(searchOnly) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the library search keeps filtering the queue after a re-render, and composes with the queue Filter box');
});
