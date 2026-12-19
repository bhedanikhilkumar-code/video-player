// Round 11342 (worker 4), from main. Round 10910 capped the favourites search at 150 drawn matches, because a common word at
// 10,000 favourites drew 10,000 rows and froze the page. The cap note told the person to type more of the title to narrow
// it - so a match past the 150th could not be reached at all without changing the question.
//
// The cap is a step now: the note under the list offers the next 150, the count it names stays the whole match set, and the
// drawn rows carry on from where they were. This guard proves every match is reachable and that each step is bounded.
const assert = require('node:assert/strict');

const now = Date.now();
const row = (i) => ({ id: ('f' + i + 'xxxxxxxxxxx').slice(0, 11), title: 'Video ' + i + ' about a fairly ordinary subject',
  ts: now - i * 60000, t: 0, dur: 600 });
const favs = Array.from({ length: 10000 }, (_, i) => row(i));
const store = { hist: favs.slice(0, 200), favs: favs, later: favs.slice(0, 50), queue: favs.slice(0, 50) };
const prefs = { lang: 'en', langPick360: true, lowFxHinted: true, histCap395: 200 };
// The app matches every term of the query anywhere in the title, so "Video 1" is titles carrying both "video" and "1" -
// 3,439 of them on this store, not the 1,111 a substring match would find.
const terms = 'video 1'.split(' ');
const matches = favs.filter((f) => terms.every((t) => f.title.toLowerCase().indexOf(t) >= 0));
const lastMatch = matches[matches.length - 1].id;

require('./round538-harness.cjs')(async ({ p }) => {
  await p.addInitScript((s) => {
    localStorage.setItem('vp-library.v1', JSON.stringify(s.store));
    localStorage.setItem('vp-prefs.v1', JSON.stringify(s.prefs));
    localStorage.setItem('vp-tour.v1', '1');
  }, { store: store, prefs: prefs });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(3000);

  const snap = () => p.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('#favList .lib-item'));
    const note = document.querySelector('#favList .fav-cap-10014');
    return { rows: rows.length, last: rows.length ? rows[rows.length - 1].getAttribute('data-vid') : '',
      note: note ? note.textContent.trim() : '', more: !!document.querySelector('#favList .fav-more-10014') };
  });

  await p.evaluate(async () => {
    const box = document.querySelector('#libSearch');
    box.value = 'Video 1';
    box.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });

  const first = await snap();
  assert.equal(first.rows, 150, 'the first draw is the cap, 150 rows: ' + JSON.stringify(first));
  assert.notEqual(first.last, lastMatch, 'and the last match is not among them, which is why it has to be reachable another way');
  const named = /of (\d+) matches/.exec(first.note);
  assert.ok(named, 'the note names the whole match set: ' + first.note);
  assert.equal(Number(named[1]), matches.length, 'and that number is the store\'s own match count (' + matches.length
    + ') rather than a guess: ' + first.note);

  assert.ok(first.more, 'the note offers the next step: ' + first.note);
  await p.evaluate(() => document.querySelector('#favList .fav-more-10014').click());
  await p.waitForTimeout(250);
  const second = await snap();
  assert.equal(second.rows, 300, 'one step draws the next 150: ' + JSON.stringify(second));
  assert.notEqual(second.last, first.last, 'and the rows carry on from where they were: ' + JSON.stringify(second));

  let steps = 1;
  for (let i = 0; i < 40; i += 1) {
    const clicked = await p.evaluate(() => { const b = document.querySelector('#favList .fav-more-10014'); if (!b) return false; b.click(); return true; });
    if (!clicked) break;
    steps += 1;
    await p.waitForTimeout(150);
  }
  const end = await snap();
  assert.ok(steps > 1, 'the list kept offering steps until it was done: ' + steps);
  assert.equal(end.rows, matches.length, 'every match is drawn at the end: ' + end.rows + ' of ' + matches.length);
  assert.equal(end.last, lastMatch, 'and the last drawn row is the last match in the store: ' + end.last + ' against ' + lastMatch);
  assert.equal(end.more, false, 'and nothing is left to offer: ' + end.note);

  console.log('PASS every favourite match is reachable: 150 first, ' + steps + ' steps, ' + end.rows + ' rows, last row is the store\'s last match');
});
