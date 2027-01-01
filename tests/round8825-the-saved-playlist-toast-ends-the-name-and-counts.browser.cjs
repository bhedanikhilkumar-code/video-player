// Round 8825 (w6): the saved-playlist toast ends the name and counts the rows.
//
// Saving a list longer than 50 as a playlist says two things - which playlist, and that only the first 50 went in. The
// card's own line had both (Saved as playlist: "Favourites" (50). Only the first 50 were saved.), and the toast, which is
// the line a person actually reads because the card repaints its hint over the message, ran them together:
// "Saved as playlist: Favourites Only the first 50 were saved." - no count, no full stop, the name glued to the next
// sentence. Measured on 2026-12-16 with 60 favourites and the card's own save button.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const favs = [];
  for (let i = 0; i < 60; i++) favs.push({ id: ('fav' + String(i).padStart(8, '0')).slice(-11), title: 'Fav ' + i });
  await p.evaluate((favs) => {
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: favs, later: [], hist: [] }));
  }, favs);
  await boot();
  await p.evaluate(() => document.getElementById('favPlBtn').click());
  /* Round 17238 (lane w27) repair: two pins had rotted. The toast now quotes the name ("Favourites" (50).) and the undo line
     replaces the sentence's full stop, so the pins that read Favourites (50). and "Only the first 50 were saved." had been
     red since those went in; the read was also one look 300 ms after the press. The pins read the line the card prints today
     and the guard waits for it, up to 4 s. */
  await p.waitForFunction(() => {
    const t = document.getElementById('vpToast');
    return !!t && /"Favourites" \(50\)\./.test(t.textContent || '');
  },null,  { timeout: 4000 }).catch(() => {});

  const said = await p.evaluate(() => {
    const t = document.getElementById('vpToast');
    return t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : null;
  });
  assert.ok(said, 'the save says something in the toast: ' + said);
  assert.match(said, /"Favourites" \(50\)\./, 'the toast ends the name and counts the rows it saved: ' + said);
  assert.match(said, /Only the first 50 were saved/, 'and it still says only the first 50 went in: ' + said);

  const rows = await p.evaluate(() => {
    let pls = []; try { pls = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]'); } catch (e) {}
    return Array.isArray(pls) && pls[0] && pls[0].items ? pls[0].items.length : null;
  });
  assert.equal(rows, 50, 'the playlist really holds 50 rows, which is what the toast now counts: ' + rows);

  assert.deepEqual(errors, []);
}).catch((e) => { console.error(e); process.exitCode = 1; });
