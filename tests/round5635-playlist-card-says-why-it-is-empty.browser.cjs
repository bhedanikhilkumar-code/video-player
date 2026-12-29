// The playlists card keeps its heading and its tools while the search box has text (round 5631),
// so a search that matched no playlist left "Saved playlists (1)" over an empty space with
// nothing saying why, while the summary above listed no playlists at all. The card now says the
// search is what emptied it.
// Round 5635.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  const seed = (playlists) => p.evaluate((pls) => {
    const now = Date.now();
    const mk = (id, t, ts) => ({ id, title: t, dur: 600, ts });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [mk('qqqqqqqqqq1', 'Queue jazz night', now - 10)], later: [], favs: [], hist: []
    }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify(pls));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, playlists);
  const openLibrary = () => p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  const state = () => p.evaluate(() => {
    const el = document.getElementById('plNomatch5635');
    const head = document.getElementById('lhPlaylists');
    return {
      exists: !!el,
      text: el ? el.textContent.trim() : '',
      vis: el ? el.checkVisibility() : false,
      head: head ? head.checkVisibility() : null,
      headText: head ? head.textContent.trim() : '',
      msg: document.getElementById('libSearchMsg').textContent.trim(),
      rows: [...document.querySelectorAll('#plList > li.pl-item')].filter((li) => li.checkVisibility()).length,
      emptyRow: [...document.querySelectorAll('#plList .lib-empty')].filter((li) => li.checkVisibility()).length
    };
  });

  await seed([{ name: 'Cooking mix', items: [{ id: 'pppppppppp1', title: 'Cooking pasta', dur: 600, ts: Date.now() - 20 }] }]);
  await boot();
  await openLibrary();
  await p.waitForTimeout(600);

  let s = await state();
  assert.equal(s.rows, 1, 'the playlist is on screen with no search (' + s.rows + ')');
  assert.equal(s.vis, false, 'and no empty line is in the way');
  assert.equal(s.msg, '', 'the summary is quiet with no search (' + s.msg + ')');

  // A search that matches the queue row and no playlist.
  await p.fill('#libSearch', 'jazz');
  await p.waitForTimeout(700);
  s = await state();
  assert.equal(s.rows, 0, 'the search hides the playlist row (' + s.rows + ')');
  assert.equal(s.vis, true, 'the card says why it is empty');
  assert.equal(s.text, 'No playlist matches this search.', 'with the words that explain it (' + s.text + ')');
  assert.equal(s.head, true, 'and the heading stays, as round 5631 decided (' + s.head + ')');
  // Round 9447: 9204 dropped the words "matching rows" from this summary - it reads "Showing 1 of 2 · Queue 1" now, and
  // the word "matching" was the only thing in it that was not a count. Re-pointed at what the app says.
  assert.equal(s.msg, 'Showing 1 of 2 \u00b7 Queue 1', 'the summary lists only the list with the match (' + s.msg + ')');

  // A search that does match the playlist takes the line away again.
  await p.fill('#libSearch', 'cooking');
  await p.waitForTimeout(700);
  s = await state();
  assert.equal(s.rows, 1, 'the matching playlist is back (' + s.rows + ')');
  assert.equal(s.vis, false, 'and the empty line is gone');
  assert.equal(s.msg, 'Showing 1 of 2 \u00b7 Playlists 1', 'the summary counts the playlist (' + s.msg + ')');

  // Clearing the box leaves the card as it was.
  await p.fill('#libSearch', '');
  await p.waitForTimeout(600);
  s = await state();
  assert.equal(s.vis, false, 'clearing the box drops the line');
  assert.equal(s.rows, 1, 'and the playlist is still there (' + s.rows + ')');

  // A scope that leaves playlists out never shows the line.
  await p.evaluate(() => { const b = document.querySelector('#libScope button[data-scope="queue"]'); if (b) b.click(); });
  await p.waitForTimeout(500);
  await p.fill('#libSearch', 'jazz');
  await p.waitForTimeout(700);
  s = await state();
  assert.equal(s.vis, false, 'a search outside the playlists scope shows no line');
  await p.evaluate(() => { const b = document.querySelector('#libScope button[data-scope="all"]'); if (b) b.click(); });
  await p.waitForTimeout(400);

  // With no playlists saved at all, the card keeps its own empty row and the new line stays out.
  await seed([]);
  await boot();
  await openLibrary();
  await p.waitForTimeout(600);
  await p.fill('#libSearch', 'jazz');
  await p.waitForTimeout(700);
  s = await state();
  assert.equal(s.vis, false, 'an empty playlists card does not grow the new line');
  assert.equal(s.emptyRow, 1, 'it keeps its own empty row (' + s.emptyRow + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the playlists card says the search is what emptied it');
});
