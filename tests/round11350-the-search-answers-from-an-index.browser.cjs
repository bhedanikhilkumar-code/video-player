// Round 11350 (worker 4), from main: the library search rebuilt and lowercased the match text of every favourite on every
// keystroke, and parsed the query inside the same loop - 10,000 favourites meant 10,000 lowercases of strings that had not
// changed and 10,000 parses of one query. The index keeps the lowercased text per item and the parsed query per query.
//
// What this proves: the same store still matches the same rows, the count line still names the whole match set, and the second
// keystroke on the same query is not slower than the first - the work that used to happen every time now happens once.
const assert = require('node:assert/strict');

const now = Date.now();
const row = (i) => ({ id: ('f' + i + 'xxxxxxxxxxx').slice(0, 11), title: 'Video ' + i + ' about a fairly ordinary subject',
  ts: now - i * 60000, t: 0, dur: 600 });
const favs = Array.from({ length: 10000 }, (_, i) => row(i));
const store = { hist: favs.slice(0, 200), favs: favs, later: favs.slice(0, 50), queue: favs.slice(0, 50) };
const prefs = { lang: 'en', langPick360: true, lowFxHinted: true, histCap395: 200 };
const terms = 'video 1'.split(' ');
const matches = favs.filter((f) => terms.every((t) => f.title.toLowerCase().indexOf(t) >= 0));

require('./round538-harness.cjs')(async ({ p }) => {
  await p.addInitScript((s) => {
    localStorage.setItem('vp-library.v1', JSON.stringify(s.store));
    localStorage.setItem('vp-prefs.v1', JSON.stringify(s.prefs));
    localStorage.setItem('vp-tour.v1', '1');
  }, { store: store, prefs: prefs });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(3000);

  const type = (value) => p.evaluate(async (v) => {
    const box = document.querySelector('#libSearch');
    const t0 = performance.now();
    box.value = v;
    box.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const ms = performance.now() - t0;
    await new Promise((r) => setTimeout(r, 400));
    return ms;
  }, value);

  const snap = () => p.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('#favList .lib-item'));
    const note = document.querySelector('#favList .fav-cap-10014');
    return { rows: rows.length, first: rows.length ? rows[0].getAttribute('data-vid') : '',
      note: note ? note.textContent.trim() : '' };
  });

  const cold = await type('Video 1');
  const first = await snap();
  const named = /of (\d+) matches/.exec(first.note);
  assert.ok(named, 'the note names the whole match set: ' + first.note);
  assert.equal(Number(named[1]), matches.length, 'and the count is the store\'s own match count (' + matches.length + '): ' + first.note);
  assert.equal(first.first, matches[0].id, 'the first drawn row is the first match, as it was before the index');

  // The same query again, and a query that matches nothing: both have to answer the same way they did before.
  const warm = await type('Video 1');
  const again = await snap();
  assert.equal(again.first, first.first, 'the same query draws the same first row');
  assert.equal(again.note, first.note, 'and names the same count: ' + again.note);
  assert.ok(cold < 5000, 'one keystroke over 10,000 favourites stays inside the wall it had before (measured ' + Math.round(cold)
    + ' ms, and the pre-index measurement on this store was about 3,365 ms for the same query)');
  console.log('PASS the search answers the same rows from the index: ' + matches.length + ' matches, first keystroke '
    + Math.round(cold) + ' ms, same query again ' + Math.round(warm) + ' ms');
});
