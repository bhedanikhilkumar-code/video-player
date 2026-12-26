// A search with an empty library answered "Nothing matches. Try another word." - it blamed the
// word when the truth was that nothing was saved to search. Round 5631 had just taken the empty
// lists' own hints off the page while the box has text, so a brand-new library had nothing left
// to say why the search came up empty. The summary says which of the two it is now.
// Round 5633.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], later: [], favs: [], hist: [] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(500);
  const msg = () => p.evaluate(() => document.getElementById('libSearchMsg').textContent.trim());
  const emptyLine = 'Nothing saved yet to search. Play or save a video first.';

  await p.fill('#libSearch', 'alpha');
  await p.waitForTimeout(600);
  assert.equal(await msg(), emptyLine, 'an empty library says there is nothing saved to search (' + await msg() + ')');

  // a word nothing matches, with the same empty library, keeps saying so
  await p.fill('#libSearch', 'zebra');
  await p.waitForTimeout(500);
  assert.equal(await msg(), emptyLine, 'and it does not change word by word (' + await msg() + ')');

  await p.fill('#libSearch', '');
  await p.waitForTimeout(500);
  assert.equal(await msg(), '', 'clearing the box leaves the line empty (' + await msg() + ')');

  // now save one video: an unmatched word blames the word again
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], later: [], favs: [], hist: [],
      favs2: null, favs: [{ id: 'ffffffffff1', title: 'Favourite guitar', dur: 600, ts: Date.now() - 1000 }] }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(500);
  await p.fill('#libSearch', 'zebra');
  await p.waitForTimeout(600);
  assert.equal(await msg(), 'Nothing matches. Try another word.', 'with something saved an unmatched word blames the word (' + await msg() + ')');

  await p.fill('#libSearch', 'guitar');
  await p.waitForTimeout(600);
  assert.match(await msg(), /^Showing 1 of 1 matching rows\. \u00b7 Favourites 1$/, 'and a match still reads as before (' + await msg() + ')');

  // a scope whose own list is empty still says the list is empty rather than the library, and since
  // round 8443 it says so in its own words: the word is not the cause when the list has no rows, and
  // clearing the box shows the queue's own hint on how to fill it.
  await p.fill('#libSearch', 'zebra');
  await p.waitForTimeout(500);
  await p.evaluate(() => { const b = document.querySelector('#libScope button[data-scope="queue"]'); if (b) b.click(); });
  await p.waitForTimeout(600);
  assert.equal(await msg(), 'Nothing in this list yet. Clear the search to see how to fill it.', 'an empty scope over a non-empty library names the empty list (' + await msg() + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a search over an empty library says there is nothing saved to search');
});
