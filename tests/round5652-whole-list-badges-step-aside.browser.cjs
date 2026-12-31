// Round 5651 made the headings count what the search shows, which left the whole-list stat badges
// beside them reading "2 unwatched · 25 min" next to "(1)", and the playlists glance line saying
// "2 playlists · 3 videos" under "Saved playlists (1)". Those describe the library, not the search,
// so they step aside while the box has text and come back when it is cleared.
// Round 5652.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, dur) => ({ id, title: t, dur: dur, ts: now - 10 });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [],
      later: [mk('llllllllll1', 'Later jazz one', 600), mk('llllllllll2', 'Later piano two', 900)],
      favs: [mk('ffffffffff1', 'Fav jazz one', 600), mk('ffffffffff2', 'Fav piano two', 900)],
      hist: [],
    }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Evening jazz', items: [{ id: 'pppppppppp1', title: 'Pl talk one' }] }]));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(800);
  const look = () => p.evaluate(() => ({
    later: (() => { const el = document.getElementById('unwLater280'); return el ? { vis: el.checkVisibility(), t: el.textContent.trim() } : null; })(),
    favs: (() => { const el = document.getElementById('unwFav280'); return el ? { vis: el.checkVisibility(), t: el.textContent.trim() } : null; })(),
    total: (() => { const el = document.getElementById('plTotalLine'); return el ? { vis: el.checkVisibility(), t: el.textContent.trim() } : null; })(),
    count: (() => { const h = document.getElementById('lhLater'); const c = h && h.parentNode.querySelector('.lib-count'); return c ? c.textContent.trim() : null; })(),
  }));

  let st = await look();
  assert.ok(st.later.vis && /2 unwatched/.test(st.later.t), 'with no search the badge counts the list (' + JSON.stringify(st.later) + ')');
  assert.ok(st.total.vis && /1 playlist/.test(st.total.t), 'and the glance line describes the playlists (' + JSON.stringify(st.total) + ')');

  await p.fill('#libSearch', 'jazz');
  await p.waitForTimeout(800);
  st = await look();
  assert.equal(st.count, '(1)', 'the heading counts what the search shows (' + st.count + ')');
  assert.equal(st.later.vis, false, 'and the whole-list badge steps aside (' + JSON.stringify(st.later) + ')');
  assert.equal(st.favs.vis, false, 'both badges (' + JSON.stringify(st.favs) + ')');
  assert.equal(st.total.vis, false, 'the playlists glance line too (' + JSON.stringify(st.total) + ')');

  await p.fill('#libSearch', '');
  await p.waitForTimeout(800);
  st = await look();
  assert.ok(st.later.vis && /2 unwatched/.test(st.later.t), 'clearing the box brings the badge back with its own words (' + JSON.stringify(st.later) + ')');
  assert.ok(st.total.vis && /1 playlist/.test(st.total.t), 'and the glance line (' + JSON.stringify(st.total) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the whole-list badges step aside while a search is on');
});
