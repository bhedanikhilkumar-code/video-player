// Round 16900 (lane w27, library share row): the share row's chips follow the store when a video loads.
//
// Measured on addb9f9f8 with one video in favourites, in Watch later and marked watched, loaded through the link box:
//
//   "☆ Add to favourites"   aria-pressed="false"   the video is a favourite
//   "🕒 Watch later"         active: false           the video is in Watch later
//   "✔ Watched - tap to undo"  (right, because the favourites chip's own paint ran and repainted it)
//
// The chips are painted before the load sets curId, and the load path repaints none of them; the watched chip only looked
// right when something else happened to repaint it. They are repainted on load now, and a video in none of the lists
// still opens with all three offering to add it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const load = async (id) => {
    await p.evaluate((v) => {
      document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=' + v;
      document.getElementById('loadBtn').click();
    }, id);
    await p.waitForTimeout(1800);
  };
  const chips = () => p.evaluate(() => {
    const g = (i) => {
      const b = document.getElementById(i);
      if (!b) return null;
      return { txt: (b.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40), pressed: b.getAttribute('aria-pressed'), active: b.classList.contains('active') };
    };
    return { fav: g('favBtn'), later: g('laterBtn'), watched: g('watchedBtn') };
  });

  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-lang-offer.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      favs: [{ id: 'aaaaaaaaaaa', title: 'Known Song' }],
      later: [{ id: 'aaaaaaaaaaa', title: 'Known Song' }],
      queue: [], hist: [{ id: 'aaaaaaaaaaa', done: true, title: 'Known Song' }], playlists: [],
    }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1200);

  await load('aaaaaaaaaaa');
  const saved = await chips();
  console.log('a video in favourites, Watch later and history: ' + JSON.stringify(saved));
  assert.match(saved.fav.txt, /In favourites/, 'the favourites chip says the video is a favourite: ' + JSON.stringify(saved.fav));
  assert.equal(saved.fav.pressed, 'true', 'and its pressed state agrees: ' + JSON.stringify(saved.fav));
  assert.match(saved.later.txt, /In watch later/, 'the Watch later chip says the video is in Watch later: ' + JSON.stringify(saved.later));
  assert.equal(saved.later.active, true, 'and it is drawn as on: ' + JSON.stringify(saved.later));
  assert.match(saved.watched.txt, /Watched - tap to undo/, 'the watched chip says the video is watched: ' + JSON.stringify(saved.watched));
  assert.equal(saved.watched.pressed, 'true', 'and its pressed state agrees: ' + JSON.stringify(saved.watched));

  // A video in none of the lists opens with all three offering to add it.
  await load('bbbbbbbbbbb');
  const fresh = await chips();
  console.log('a video in no list: ' + JSON.stringify(fresh));
  assert.match(fresh.fav.txt, /Add to favourites/, 'a fresh video opens with the favourites chip offering to add it: ' + JSON.stringify(fresh.fav));
  assert.equal(fresh.fav.pressed, 'false', 'and its pressed state agrees: ' + JSON.stringify(fresh.fav));
  assert.match(fresh.later.txt, /Watch later/, 'the Watch later chip offers to save it: ' + JSON.stringify(fresh.later));
  assert.equal(fresh.later.active, false, 'and it is not drawn as on: ' + JSON.stringify(fresh.later));
  assert.match(fresh.watched.txt, /Mark as watched/, 'the watched chip offers to mark it: ' + JSON.stringify(fresh.watched));
  assert.equal(fresh.watched.pressed, 'false', 'and its pressed state agrees: ' + JSON.stringify(fresh.watched));
});
