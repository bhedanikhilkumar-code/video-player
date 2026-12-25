// The Saved playlists card has two filters: the library search box and its own "Find a playlist"
// box. Each counted only its own verdict, so with a search that matched one playlist and a find
// term that matched a different one the card showed nothing while the summary still read
// "Playlists 1", and neither box said the other was the reason. Each box now records its verdict
// on the row, counts only what both leave visible, and the card says when the two together are
// what emptied it.
// Round 5658.
// Round 9001 moved one assertion in here. This round had the line above the card (plNomatch5635) say
// "No playlist matches both the search and the find box."; the decision since is that the card owns that
// answer - it sits where the results would be - and the line above goes quiet while the find box has
// text. So the sentence is pinned on the card's own line (#plFilterMsg) and the line above is pinned
// empty, which is what the person now sees.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const vid = (id, t) => ({ id, title: t, ts: now - 1000, dur: 300 });
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'Jazz night', items: [vid('jazzjazzjj1', 'Jazz blues hour')] },
      { name: 'Rock mix', items: [vid('rockrockrr1', 'Rock anthem')] },
      { name: 'Study set', items: [vid('studystudy1', 'Study beats')] },
      { name: 'Workout', items: [vid('workoutwoo1', 'Workout push')] },
    ]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], queue: [], later: [], favs: [], qcur: null }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(800);
  const look = () => p.evaluate(() => {
    const rows = [...document.querySelectorAll('#plList > li.pl-item')];
    const shown = rows.filter((li) => !li.hidden && li.style.display !== 'none').map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 10));
    const line = document.getElementById('plNomatch5635');
    return {
      shown,
      card: line && line.style.display !== 'none' ? line.textContent.trim() : '',
      findMsg: (() => { const m = document.getElementById('plFilterMsg'); return m && !m.hidden ? m.textContent.trim() : ''; })(),
      summary: (document.getElementById('libSearchMsg') || {}).textContent || '',
    };
  });

  await p.fill('#libSearch', 'rock');
  await p.waitForTimeout(700);
  let st = await look();
  assert.deepEqual(st.shown, ['Rock mix1 '], 'the search alone shows the one playlist it matches (' + JSON.stringify(st.shown) + ')');
  assert.match(st.summary, /Playlists 1/, 'and the summary counts it (' + st.summary + ')');
  assert.equal(st.card, '', 'with nothing wrong, the card says nothing');

  // A find term that matches a different playlist: both boxes hide the other's match.
  await p.fill('#plFilterIn', 'jazz');
  await p.waitForTimeout(700);
  st = await look();
  assert.deepEqual(st.shown, [], 'the two boxes together leave nothing on screen (' + JSON.stringify(st.shown) + ')');
  assert.equal(st.card, '', 'the line above the card stays quiet while the card answers (' + st.card + ')');
  assert.equal(st.findMsg, 'No playlist matches both the search and the find box.', 'and the card says the two together are why (' + st.findMsg + ')');
  assert.doesNotMatch(st.summary, /Playlists 1/, 'the summary no longer counts a playlist that is not on screen (' + st.summary + ')');

  // Clearing the find box brings the search's match back.
  await p.fill('#plFilterIn', '');
  await p.waitForTimeout(700);
  st = await look();
  assert.deepEqual(st.shown, ['Rock mix1 '], 'clearing the find box brings back the playlist the search matched (' + JSON.stringify(st.shown) + ')');
  assert.equal(st.card, '', 'and the card line goes away (' + st.card + ')');
  assert.match(st.summary, /Playlists 1/, 'and the summary counts it again (' + st.summary + ')');

  // The find box on its own still reports its own empty state.
  await p.fill('#libSearch', '');
  await p.waitForTimeout(600);
  await p.fill('#plFilterIn', 'zzz');
  await p.waitForTimeout(700);
  st = await look();
  assert.deepEqual(st.shown, [], 'a find term nothing matches leaves the list empty (' + JSON.stringify(st.shown) + ')');
  assert.equal(st.findMsg, 'No playlist matches.', 'and the find box says so in its own words (' + st.findMsg + ')');
  assert.equal(st.card, '', 'without blaming the search (' + st.card + ')');

  // Both boxes matching the same playlist leave it on screen.
  await p.fill('#plFilterIn', 'jazz');
  await p.waitForTimeout(600);
  await p.fill('#libSearch', 'jazz');
  await p.waitForTimeout(700);
  st = await look();
  assert.deepEqual(st.shown, ['Jazz night'], 'a search and a find term that agree leave the playlist on screen (' + JSON.stringify(st.shown) + ')');
  assert.equal(st.card, '', 'and nothing claims a conflict (' + st.card + ')');
  assert.equal(st.findMsg, '', 'and the find box reports no empty state (' + st.findMsg + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the playlist search and find box do not hide each other');
});
