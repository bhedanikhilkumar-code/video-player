// GUARD-BUDGET: 90 s
// Round 16582: clearing the lyrics says it cleared, and the timings do not follow the new words.
//
// Measured on the tree at 16560 (all three green): Clear answers "Lyrics cleared - press Alt+Z to undo."
// on the toast, the box, the count and the hint go back to their empty state, and pasting new lines
// afterwards shows a plain count with no "timed lines" clause - the sync the store still holds for that
// video is not applied to words the person just wrote. Pinned because a stale timing silently attached to
// new lyrics would look like a normal synced card.
const assert = require('node:assert/strict');
const ID = 'dQw4w9WgXcQ';

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate((ID) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: ID, title: 'fixture' }], favs: [], later: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-lyrics.v1', JSON.stringify({ [ID]: 'L1\nL2\nL3' }));
    localStorage.setItem('vp-lyr-sync.v1', JSON.stringify({ [ID]: [0, 30, 60] }));
  }, ID);
  await boot();
  await require('./fake-saved-video.cjs')({ p, duration: 100 });
  await p.waitForTimeout(900);
  await p.evaluate(() => { const r = document.querySelector('#queueList .lib-open'); if (r) r.click(); });
  await p.waitForTimeout(1600);

  const read = (sel) => p.evaluate((s) => { const e = document.querySelector(s); return e ? (e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim() : ''; }, sel);
  const box = () => p.evaluate(() => (document.getElementById('lyricsBox') || {}).value || '');
  assert.match(await read('#lyricsCount'), /timed lines: 3/, 'the premise: the card starts with three timed lines, got: ' + JSON.stringify(await read('#lyricsCount')));

  // 1. The clear says it cleared.
  await p.evaluate(() => { const b = document.getElementById('lyricsClearBtn'); if (b) b.click(); });
  await p.waitForTimeout(700);
  const said = await read('#vpToast');
  assert.match(said, /Lyrics cleared/, 'the clear says it cleared, got: ' + JSON.stringify(said));
  assert.match(said, /undo/i, 'and offers the undo, got: ' + JSON.stringify(said));

  // 2. The box, the count and the hint go back to their empty state.
  await p.waitForTimeout(900);
  assert.equal((await box()).trim(), '', 'the box is empty');
  assert.match(await read('#lyricsCount'), /^0 \/ \d+$/, 'and the count is a plain zero, got: ' + JSON.stringify(await read('#lyricsCount')));
  assert.doesNotMatch(await read('#lyricsCount'), /timed lines/, 'with no timed-lines clause left');
  assert.match(await read('#lyricsHint'), /Paste a song's words once/, 'and the hint is back to its own sentence');

  // 3. New words do not inherit the timing the store still holds.
  await p.evaluate(() => { const b = document.getElementById('lyricsBox'); b.value = 'new one\nnew two'; b.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.waitForTimeout(1600);
  const after = await read('#lyricsCount');
  assert.match(after, /^1[0-9] \/ \d+$/, 'the new words are counted, got: ' + JSON.stringify(after));
  assert.doesNotMatch(after, /timed lines/, 'and carry no timing of their own, got: ' + JSON.stringify(after));

  assert.deepEqual(errors, []);
  console.log('PASS round 16582: the lyrics clear says it cleared, and no stale timing follows the new words');
}).catch((e) => { console.error('FAIL: ' + String((e && e.message) || e)); process.exitCode = 1; });
