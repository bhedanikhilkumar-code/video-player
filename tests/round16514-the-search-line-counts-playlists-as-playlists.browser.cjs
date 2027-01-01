// Round 16403 (lane w27, library search): the line above the lists counts playlists as playlists.
//
// Measured on 64ef8c34f with two playlists holding three videos (Road trip: 2, Gym mix: 1), searching "pl two":
//
//   the line said   "Showing 1 of 2 videos - Playlists 1"
//   the rows said   "Road trip ... 1 video" and "Gym mix ... 2 videos"
//
// The playlists card draws playlist rows, so the 2 in that sentence are playlists, not videos. The line names the kind
// of row it counts now: playlists for the playlists card, videos for the rest, and both when a word matches both.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const vid = (pre, i) => (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11);
  const seed = async (lib, pls) => {
    await p.evaluate(({ lib, pls }) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-lang-offer.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify(lib));
      localStorage.setItem('vp-playlists.v1', JSON.stringify(pls || []));
    }, { lib, pls });
    await boot();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(900);
    await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
    await p.waitForTimeout(500);
  };
  const type = async (w) => {
    await p.evaluate((v) => { const b = document.getElementById('libSearch'); b.value = v; b.dispatchEvent(new Event('input', { bubbles: true })); }, w);
    await p.waitForTimeout(1700);
  };
  const line = () => p.evaluate(() => {
    const t = (el) => (el ? (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim() : '');
    return t(document.getElementById('libSearchMsg'));
  });
  const empty = { queue: [], favs: [], later: [], hist: [], playlists: [] };

  // A: two playlists, three videos inside them - the line counts playlists.
  await seed(empty, [
    { name: 'Road trip', items: [{ id: vid('p', 1), title: 'Pl one', dur: 600 }, { id: vid('p', 2), title: 'Pl two', dur: 600 }] },
    { name: 'Gym mix', items: [{ id: vid('p', 3), title: 'Pl three', dur: 600 }] },
  ]);
  await type('pl two');
  const A = await line();
  console.log('A playlists only: ' + JSON.stringify(A));
  assert.equal(A, 'Showing 1 of 2 playlists · Playlists 1', 'the line counts playlist rows as playlists: ' + JSON.stringify(A));

  // B: the videos-only sentence is unchanged.
  await seed({ queue: [], favs: [1, 2, 3].map((i) => ({ id: vid('f', i), title: 'Fav row ' + i, dur: 600 })), later: [], hist: [], playlists: [] }, []);
  await type('row 2');
  const B = await line();
  console.log('B videos only: ' + JSON.stringify(B));
  assert.equal(B, 'Showing 1 of 3 videos · Favourites 1', 'a word that matches videos still counts videos: ' + JSON.stringify(B));

  // C: a word that matches a video and a playlist says both.
  await seed({ queue: [], favs: [{ id: vid('f', 1), title: 'Shared mango', dur: 600 }], later: [], hist: [], playlists: [] }, [
    { name: 'Road trip', items: [{ id: vid('p', 1), title: 'Mango clip', dur: 600 }] },
    { name: 'Gym mix', items: [{ id: vid('p', 2), title: 'Pl three', dur: 600 }] },
  ]);
  await type('mango');
  const C = await line();
  console.log('C both kinds: ' + JSON.stringify(C));
  assert.equal(C.startsWith('Showing 1 of 1 video and 1 of 2 playlists'), true, 'a word that matches both kinds names both: ' + JSON.stringify(C));
  assert.equal(/Favourites 1/.test(C), true, 'and the parts still name the favourites row: ' + JSON.stringify(C));
  assert.equal(/Playlists 1/.test(C), true, 'and the playlists row: ' + JSON.stringify(C));
});
