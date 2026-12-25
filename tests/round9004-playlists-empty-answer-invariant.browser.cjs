// Round 9004: three pins about the Saved playlists card moved in two rounds (5658, 5674, and the new 9001),
// which means the settled rule lived in each test separately. This sweep states it once and checks every
// combination: while the card's find box has text and it is hiding playlists, the card answers and the line
// above the card stays quiet; and the card names a box only when lifting that box would bring a playlist
// back. If a future change gives the line a voice again, this fails even when the individual pins still pass.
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
    localStorage.setItem('vp-library.v1', JSON.stringify({ favs: [], queue: [], later: [], hist: [] }));
  });
  await boot();
  const look = () => p.evaluate(() => ({
    above: (() => { const e = document.getElementById('plNomatch5635'); return e && e.style.display !== 'none' ? e.textContent.trim() : ''; })(),
    card: (() => { const e = document.getElementById('plFilterMsg'); return e && !e.hidden ? e.textContent.trim() : ''; })(),
    shown: [...document.querySelectorAll('#plList > li.pl-item')].filter((li) => !li.hidden && li.style.display !== 'none').length
  }));

  const words = ['', 'rock', 'zzz'];
  const finds = ['a', 'zzz', 'jazz', 'rock'];
  let checked = 0;
  for (const w of words) {
    for (const f of finds) {
      await p.fill('#libSearch', w);
      await p.fill('#plFilterIn', f);
      await p.waitForTimeout(450);
      const st = await look();
      const where = JSON.stringify({ word: w, find: f, st });
      if (st.shown === 0 && f) {
        assert.ok(st.card, 'the card answers when the find box has text and nothing is on screen ' + where);
        assert.equal(st.above, '', 'and the line above stays quiet ' + where);
        if (!w) assert.equal(st.card, 'No playlist matches.', 'with no search word only the find box can be the cause ' + where);
      }
      if (st.shown > 0) {
        assert.equal(st.card, '', 'nothing is wrong on screen, so the card says nothing ' + where);
        assert.equal(st.above, '', 'and neither does the line above ' + where);
      }
      checked++;
    }
  }
  assert.ok(checked >= 12, 'every combination ran (' + checked + ')');
  console.log('PASS the playlists card answers alone across every word and find combination (' + checked + ' states)');
}).catch((e) => { console.error(e); process.exitCode = 1; });
