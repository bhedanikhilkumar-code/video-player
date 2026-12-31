// "Include notes" is off by default, so a word that only a private note held ended at "Nothing
// matches. Try another word." - the word was right and the setting was the reason. The line now
// names the setting when turning it on would really show a row, and keeps the old advice when it
// would not.
// Round 5639.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  const seed = () => p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t) => ({ id, title: t, dur: 600, ts: now - 10 });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], later: [], favs: [mk('ffffffffff1', 'Fav jazz one'), mk('ffffffffff2', 'Fav piano two')], hist: [],
    }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ ffffffffff1: 'practice the zebra riff' }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  const msg = () => p.evaluate(() => document.getElementById('libSearchMsg').textContent.trim());
  const rows = () => p.evaluate(() => [...document.querySelectorAll('#favList > li')].filter((li) => li.checkVisibility()).length);
  const word = 'Nothing matches. Try another word.';
  const notes = 'Nothing matches. Include notes is off, so your notes were not searched.';

  await seed();
  await boot();
  await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(700);

  // A word only the note holds: the line names the setting, not the typing.
  await p.fill('#libSearch', 'zebra');
  await p.waitForTimeout(700);
  assert.equal(await msg(), notes, 'the note-only word names the notes setting (' + await msg() + ')');

  // Turning notes on finds it, and the line goes back to counting.
  await p.evaluate(() => document.getElementById('libNotesBtn').click());
  await p.waitForTimeout(700);
  assert.equal(await rows(), 1, 'the note row appears once notes are searched (' + await rows() + ')');
  assert.match(await msg(), /Showing 1 of 2 (?:matching rows|videos)\.? · Favourites 1/, 'the count comes back (' + await msg() + ')');

  // Notes off again: a word that is nowhere still gets the old advice.
  await p.evaluate(() => document.getElementById('libNotesBtn').click());
  await p.fill('#libSearch', 'qqqq');
  await p.waitForTimeout(700);
  assert.equal(await msg(), word, 'a word that is nowhere keeps the plain advice (' + await msg() + ')');

  // A note beside a rule the row fails is not a promise: the note cannot make a long video short.
  await p.fill('#libSearch', 'zebra is:short');
  await p.waitForTimeout(700);
  assert.equal(await msg(), word, 'a note cannot answer a length rule (' + await msg() + ')');

  // A word the row's own title holds keeps counting even with notes off.
  await p.fill('#libSearch', 'jazz');
  await p.waitForTimeout(700);
  assert.match(await msg(), /Showing 1 of 2 (?:matching rows|videos)\.? · Favourites 1/, 'a title match is untouched (' + await msg() + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the empty line names the notes setting');
});
