// Round 5641 made the playlists and archived headings count what the search left, but the four list
// headings kept the library's own count: "Watch later (2)" over the one row on screen. They follow
// the search now and go back to the library's count when the box empties.
// Round 5651.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t) => ({ id, title: t, dur: 600, ts: now - 10 });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [mk('qqqqqqqqqq1', 'Queue jazz one'), mk('qqqqqqqqqq2', 'Queue piano two')],
      later: [mk('llllllllll1', 'Later jazz one'), mk('llllllllll2', 'Later piano two')],
      favs: [mk('ffffffffff1', 'Fav jazz one'), mk('ffffffffff2', 'Fav piano two')],
      hist: [mk('hhhhhhhhhh1', 'Hist jazz one'), mk('hhhhhhhhhh2', 'Hist piano two')],
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(800);
  const counts = () => p.evaluate(() => {
    const one = (id) => { const h = document.getElementById(id); if (!h) return null; const c = h.parentNode.querySelector('.lib-count'); return c ? c.textContent.trim() : null; };
    return { queue: one('lhQueue'), later: one('lhLater'), favs: one('lhFavs'), hist: one('lhHist') };
  });

  let c = await counts();
  assert.deepEqual(c, { queue: '(2)', later: '(2)', favs: '(2)', hist: '(2)' }, 'with no search each heading counts its list (' + JSON.stringify(c) + ')');

  await p.fill('#libSearch', 'jazz');
  await p.waitForTimeout(800);
  c = await counts();
  assert.deepEqual(c, { queue: '(1)', later: '(1)', favs: '(1)', hist: '(1)' }, 'a search leaves each heading counting what it shows (' + JSON.stringify(c) + ')');

  await p.fill('#libSearch', 'zebra');
  await p.waitForTimeout(800);
  c = await counts();
  assert.deepEqual(c, { queue: '', later: '', favs: '', hist: '' }, 'a search that matches nothing drops the counts (' + JSON.stringify(c) + ')');

  await p.fill('#libSearch', '');
  await p.waitForTimeout(800);
  c = await counts();
  assert.deepEqual(c, { queue: '(2)', later: '(2)', favs: '(2)', hist: '(2)' }, 'clearing the box restores them (' + JSON.stringify(c) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the list heading counts follow the search');
});
