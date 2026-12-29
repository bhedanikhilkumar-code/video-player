// A search made only of rules - is:short, tag:exam, has:note, -word -word - has no word of its
// own, so "Nothing matches. Try another word." asked the user to change something that was not
// there, with the operator help sitting right under the box. A wordless search now says the
// rules are what found nothing; the empty-library line (round 5633) still wins.
// Round 5636.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  const openLibrary = () => p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  const seed = (library) => p.evaluate((lib) => {
    const now = Date.now();
    const mk = (id, t, dur) => ({ id, title: t, dur: dur || 600, ts: now - 10 });
    const shaped = { queue: [], later: [], favs: [], hist: [] };
    Object.keys(lib).forEach((k) => { shaped[k] = lib[k].map((x) => mk(x[0], x[1], x[2])); });
    localStorage.setItem('vp-library.v1', JSON.stringify(shaped));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, library);
  const msg = () => p.evaluate(() => document.getElementById('libSearchMsg').textContent.trim());
  const rules = 'Nothing matches these rules.';
  const word = 'Nothing matches. Try another word.';

  await seed({ queue: [['qqqqqqqqqq1', 'Queue long talk', 900]], favs: [['ffffffffff1', 'Fav guitar', 600]] });
  await boot();
  await openLibrary();
  await p.waitForTimeout(600);

  // Rules that find nothing: there is no word to change.
  for (const q of ['is:short', 'tag:nope', 'has:note', '-guitar -talk']) {
    await p.fill('#libSearch', q);
    await p.waitForTimeout(600);
    assert.equal(await msg(), rules, '"' + q + '" has no word of its own, so the rules are blamed (' + await msg() + ')');
  }

  // A word, or a quoted phrase, that finds nothing keeps the old advice.
  for (const q of ['zebra', '"jazz night"']) {
    await p.fill('#libSearch', q);
    await p.waitForTimeout(600);
    assert.equal(await msg(), word, '"' + q + '" is a word, so the word is blamed (' + await msg() + ')');
  }

  // A word plus a rule that finds nothing is still a word search.
  await p.fill('#libSearch', 'zebra is:short');
  await p.waitForTimeout(600);
  assert.equal(await msg(), word, 'a word beside a rule keeps the word advice (' + await msg() + ')');

  // Rules that do match still show the count, untouched.
  await p.fill('#libSearch', 'is:long');
  await p.waitForTimeout(600);
  assert.equal(await msg(), 'Showing 2 of 2 matching rows. \u00b7 Queue 1 \u00b7 Favourites 1', 'a matching rule still counts (' + await msg() + ')');

  // An empty library is the more useful thing to hear, rules or not.
  await seed({});
  await boot();
  await openLibrary();
  await p.waitForTimeout(600);
  await p.fill('#libSearch', 'is:short');
  await p.waitForTimeout(700);
  assert.equal(await msg(), 'Nothing saved yet to search. Play or save a video first.', 'an empty library still says so (' + await msg() + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a wordless search says the rules found nothing');
});
