// Round 5639 named the notes setting when turning notes on would show a list row. A note inside
// a playlist got the old advice, though turning notes on shows that playlist row (round 5613) -
// the same note, two different answers. The check now looks at playlists and the archived shelf.
// Round 5640.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  const seed = () => p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t) => ({ id, title: t, dur: 600, ts: now - 10 });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], later: [], favs: [mk('ffffffffff1', 'Fav jazz one')], hist: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'Evening set', items: [{ id: 'pppppppppp1', title: 'Pl talk one' }, { id: 'pppppppppp2', title: 'Pl talk two' }] },
    ]));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ pppppppppp2: 'drill the zebra line' }));
    localStorage.setItem('vp-archive388.v1', JSON.stringify([{ id: 'aaaaaaaaaa1', title: 'Archived tape', dur: 600, ts: now - 10 }]));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  const msg = () => p.evaluate(() => document.getElementById('libSearchMsg').textContent.trim());
  const plRows = () => p.evaluate(() => [...document.querySelectorAll('#plList > li')].filter((li) => li.checkVisibility()).length);
  const word = 'Nothing matches. Try another word.';
  const notes = 'Nothing matches. Include notes is off, so your notes were not searched.';

  await seed();
  await boot();
  await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(800);

  // The note lives inside a playlist: same line as a list row now.
  await p.fill('#libSearch', 'zebra');
  await p.waitForTimeout(700);
  assert.equal(await msg(), notes, 'a note inside a playlist names the setting too (' + await msg() + ')');

  // And turning notes on really does show that playlist row.
  await p.evaluate(() => document.getElementById('libNotesBtn').click());
  await p.waitForTimeout(800);
  assert.equal(await plRows(), 1, 'the playlist row appears once notes are searched (' + await plRows() + ')');
  assert.equal(await msg(), 'Showing 1 of 2 matching rows. \u00b7 Playlists 1', 'and the summary counts it (' + await msg() + ')');
  await p.evaluate(() => document.getElementById('libNotesBtn').click());

  // A note on an archived video is the same promise.
  await p.evaluate(() => { const raw = JSON.parse(localStorage.getItem('vp-notes.v1')); raw['aaaaaaaaaa1'] = 'watch the zebra clip'; localStorage.setItem('vp-notes.v1', JSON.stringify(raw)); });
  await p.evaluate(() => document.getElementById('libSearch').value = '');
  await p.fill('#libSearch', 'zebra');
  await p.waitForTimeout(800);
  assert.equal(await msg(), notes, 'a note on an archived video names the setting too (' + await msg() + ')');

  // A word nowhere keeps the old advice, and a title match is untouched.
  await p.fill('#libSearch', 'qqqq');
  await p.waitForTimeout(700);
  assert.equal(await msg(), word, 'a word that is nowhere keeps the plain advice (' + await msg() + ')');
  await p.fill('#libSearch', 'jazz');
  await p.waitForTimeout(700);
  assert.equal(await msg(), 'Showing 1 of 2 matching rows. \u00b7 Favourites 1', 'a title match is untouched (' + await msg() + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the notes line sees playlists and the archive');
});
