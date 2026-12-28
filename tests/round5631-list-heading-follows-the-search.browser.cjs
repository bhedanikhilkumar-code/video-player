// A search hid a list's rows but left the list's own heading, its count and its sort chips on
// screen over nothing: "Up next (queue)(2)" over an empty space read as a broken queue, and a
// search that matched one favourite still made you scroll past four empty sections to reach it.
// The Archived shelf (round 5552), the channel groups (round 5623) and the day headings (round
// 5628) already leave themselves out when nothing under them matches. The lists follow the same
// rule now, and come back the moment the box is cleared or a row matches again.
// Round 5631.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, ts, extra) => Object.assign({ id, title: t, dur: 600, ts }, extra || {});
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [mk('qqqqqqqqqq1', 'Queue jazz night', now - 100), mk('qqqqqqqqqq2', 'Queue piano lesson', now - 200)],
      later: [mk('llllllllll1', 'Later cooking', now - 300), mk('llllllllll2', 'Later cycling', now - 400)],
      favs: [mk('ffffffffff1', 'Alpha morning talk', now - 500, { t: 120 }), mk('ffffffffff2', 'Favourite guitar', now - 600)],
      hist: [mk('hhhhhhhhhh1', 'Watched violin', now - 700, { t: 30 }), mk('hhhhhhhhhh2', 'Watched drums', now - 800)]
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(500);

  const heads = () => p.evaluate(() => {
    const ids = { Queue: 'lhQueue', Playlists: 'lhPlaylists', 'Watch later': 'lhLater', Favourites: 'lhFavs', History: 'lhHist' };
    const out = {};
    Object.keys(ids).forEach(k => { const el = document.getElementById(ids[k]); out[k] = !!(el && el.checkVisibility && el.checkVisibility()); });
    return out;
  });
  const rows = () => p.evaluate(() => {
    const out = {};
    ['queueList', 'laterList', 'favList', 'histList'].forEach(id => {
      const ul = document.getElementById(id);
      out[id] = ul ? [...ul.children].filter(li => li.checkVisibility && li.checkVisibility()
        && !li.querySelector('.lib-empty')
        && !(li.classList && (li.classList.contains('hist-day') || li.classList.contains('fav-fold-row')))).length : 0;
    });
    return out;
  });
  const msg = () => p.evaluate(() => document.getElementById('libSearchMsg').textContent.trim());

  const allOn = { Queue: true, Playlists: true, 'Watch later': true, Favourites: true, History: true };
  assert.deepEqual(await heads(), allOn, 'every list heading is on the page with an empty box (' + JSON.stringify(await heads()) + ')');

  await p.fill('#libSearch', 'alpha');
  await p.waitForTimeout(700);
  assert.deepEqual(await rows(), { queueList: 0, laterList: 0, favList: 1, histList: 0 },
    'the search leaves one favourite row on screen (' + JSON.stringify(await rows()) + ')');
  assert.deepEqual(await heads(), { Queue: false, Playlists: true, 'Watch later': false, Favourites: true, History: false },
    'only the heading of the list with the match is left, and the playlists card keeps its own heading (' + JSON.stringify(await heads()) + ')');
  assert.match(await msg(), /Favourites 1$/, 'the summary still names the list the match is in (' + await msg() + ')');

  await p.fill('#libSearch', '');
  await p.waitForTimeout(700);
  assert.deepEqual(await heads(), allOn, 'clearing the box brings every heading back (' + JSON.stringify(await heads()) + ')');
  assert.deepEqual(await rows(), { queueList: 2, laterList: 2, favList: 2, histList: 2 }, 'and every row with it');

  await p.fill('#libSearch', 'zebra');
  await p.waitForTimeout(700);
  assert.deepEqual(await heads(), { Queue: false, Playlists: true, 'Watch later': false, Favourites: false, History: false },
    'a word nothing matches leaves no empty list heading over nothing (' + JSON.stringify(await heads()) + ')');
  assert.equal(await msg(), 'Nothing matches. Try another word.', 'and the box says so (' + await msg() + ')');

  await p.fill('#libSearch', 'guitar');
  await p.waitForTimeout(700);
  assert.deepEqual(await heads(), { Queue: false, Playlists: true, 'Watch later': false, Favourites: true, History: false },
    'a second search follows the rows again (' + JSON.stringify(await heads()) + ')');

  await p.fill('#libSearch', '');
  await p.waitForTimeout(700);
  assert.deepEqual(await heads(), allOn, 'and clearing it restores the page once more (' + JSON.stringify(await heads()) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS a list heading leaves the page when the search leaves it no rows');
});
