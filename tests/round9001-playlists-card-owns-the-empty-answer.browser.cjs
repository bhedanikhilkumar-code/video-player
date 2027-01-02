// Round 9001: the Saved playlists card has two boxes that can empty it - the library search and its own
// find box - and two lines answered for it. With the find box alone hiding every playlist the line above
// said "both boxes", sending a person to a box that would reveal nothing; in the both-boxes case both
// lines printed the same sentence. The decision: the card owns the answer, because it sits where the
// results would be. It names the box or boxes that actually exclude rows, and the line above stays quiet
// while the find box has text.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    const vid = (id, t) => ({ id, title: t, ts: 1000, dur: 300 });
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'Rock mix', items: [vid('rockrockrr1', 'Rock anthem')] },
      { name: 'Jazz night', items: [vid('jazzjazzjj1', 'Jazz blues')] },
      { name: 'Study set', items: [vid('studystudy1', 'Study beats')] },
      { name: 'Workout', items: [vid('workoutwoo1', 'Workout push')] }
    ]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], queue: [], later: [], favs: [] }));
  });
  await boot();
  const look = () => p.evaluate(() => {
    const line = document.getElementById('plNomatch5635');
    const findMsg = document.getElementById('plFilterMsg');
    return {
      above: line && line.style.display !== 'none' ? line.textContent.trim() : '',
      card: findMsg && !findMsg.hidden ? findMsg.textContent.trim() : '',
      summary: (document.getElementById('libSearchMsg') || {}).textContent.trim(),
      shown: [...document.querySelectorAll('#plList > li.pl-item')].filter((li) => !li.hidden && li.style.display !== 'none').length
    };
  });

  await p.fill('#libSearch', 'rock');
  await p.waitForTimeout(700);
  let st = await look();
  assert.equal(st.shown, 1, 'the search shows the one playlist it matches');
  assert.equal(st.above, '', 'with nothing wrong, the card says nothing');
  assert.equal(st.card, '', 'and neither does the find box');

  // Both boxes hide the other's match: the card names both, the line above stays quiet.
  await p.fill('#plFilterIn', 'jazz');
  await p.waitForTimeout(700);
  st = await look();
  assert.equal(st.shown, 0, 'the two boxes together leave nothing on screen');
  assert.equal(st.card, 'No playlist matches both the search and the find box.', 'the card names both boxes (' + st.card + ')');
  assert.equal(st.above, '', 'and the line above does not repeat it (' + st.above + ')');

  // The find box alone hides everything: the card says so and mentions no other box.
  await p.fill('#plFilterIn', 'zzz');
  await p.waitForTimeout(700);
  st = await look();
  assert.equal(st.card, 'No playlist matches.', 'the find box alone is the cause (' + st.card + ')');
  assert.doesNotMatch(st.card, /search/, 'so the card does not send the person to the search box');
  assert.equal(st.above, '', 'and the line above stays quiet (' + st.above + ')');

  // The word alone excludes everything, with the find box cleared: the line above answers again.
  await p.fill('#plFilterIn', '');
  await p.fill('#libSearch', 'zzz');
  await p.waitForTimeout(700);
  st = await look();
  assert.equal(st.card, '', 'no find term, so the card says nothing');
  assert.equal(st.above, 'No playlist matches this search.', 'the line above names the search (' + st.above + ')');
  console.log('PASS the playlists card owns the empty answer and names only the box that excludes rows');
}).catch((e) => { console.error(e); process.exitCode = 1; });
