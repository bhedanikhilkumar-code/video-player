// Run with: node tests/round12705-three-videos-saved-in-a-playlist-count-as-three.browser.cjs
//
// Round 12705 (lane 11, the settings sentences). The Automatic backup hint says: "When the last backup is that old, the
// app downloads a new backup file by itself. It waits until you have saved at least three videos."
//
// Measured before the fix: the count added the number of playlists, not the videos in them, so three videos saved in
// one playlist was a count of one and the backup never came - the sentence's "at least three videos" was not what the
// gate counted. The guard holds both halves: two saved videos still wait, three saved in Watch later still back up,
// and three saved inside one playlist now back up too.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const ids = ['aaaaaaaaaa1', 'aaaaaaaaaa2', 'aaaaaaaaaa3'];
  const seed = async (pl, later) => {
    seen.length = 0;
    await p.evaluate(([pl, la]) => {
      localStorage.clear();
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: la }));
      localStorage.setItem('vp-playlists.v1', JSON.stringify(pl));
      localStorage.setItem('vp-autobk.v1', '7');
      localStorage.removeItem('vp-backup-last.v1');
    }, [pl, later]);
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  };
  const rows = (n) => ids.slice(0, n).map((id, i) => ({ id: id, title: 'Saved ' + (i + 1) }));
  // Round 16033 (w3-storage): the file the app downloads by itself starts about four seconds after the page loads, and this
  // guard attached its listener only once the page had said it was ready - on a loaded box that is later than the
  // download, so the file was already gone and the case read as "nothing was downloaded". The listener is attached
  // before the page can start it, and each seed clears what the previous case saw, so a file that arrives while the page
  // is still coming up is the answer rather than a miss.
  const seen = [];
  p.on('download', (d) => { try { seen.push(d.suggestedFilename()); } catch (eSeen) {} });
  const watch = async (ms) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      if (seen.length) return seen[seen.length - 1];
      await new Promise((r) => setTimeout(r, 150));
    }
    return null;
  };

  // Two saved videos: the app waits, as the sentence says.
  await seed([], rows(2));
  assert.equal(await watch(7000), null, 'two saved videos are not three, so nothing is downloaded');

  // Three saved videos in Watch later: the backup comes by itself.
  await seed([], rows(3));
  assert.match(String(await watch(8000)), /^video-player-backup-/, 'three saved videos back up by themselves');

  // Three saved videos inside one playlist: the same three saved videos.
  await seed([{ name: 'Study', items: rows(3) }], []);
  const name = await watch(8000);
  assert.match(String(name), /^video-player-backup-/, 'three videos saved in a playlist count as three saved videos');
  assert.ok(await p.evaluate(() => Number(localStorage.getItem('vp-backup-last.v1')) > 0), 'and the backup is recorded as made');

  assert.deepEqual(errors, []);
  console.log('round12705: the three-video gate counts the videos saved in a playlist, not the playlists');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
