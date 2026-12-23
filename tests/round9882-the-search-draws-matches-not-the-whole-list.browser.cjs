// Round 9882 (w15): one keystroke in the library search built every favourite to show a handful.
//
// The filter is DOM-based: it walks the rows in the list and hides the ones that do not match. The favourites fold is
// skipped while the box has text (round 324's promise, that a search can reach favourite 31+), so every favourite was
// built and laid out to show a few. Measured at 10,000 favourites: typing "Video 999" drew 10,000 rows to show 19, in
// 5,255 ms; the control at 200 favourites drew 200, showed 13, in 497 ms. The cost follows the drawn rows.
//
// Row 1 is the cost: with 5,000 favourites a search that matches a few must not draw the whole list - the rows drawn
// are the rows that match, and the hidden ones are gone rather than built and hidden.
// Row 2 is the count round 9872 exists to protect: the summary must still speak for the store (5,300 videos), not for
// the rows that happen to be drawn - a first version of this fix read "of 315" because the walk only saw 15 rows.
// Row 3 is round 324's promise kept: a search that matches more than the fold's 30 draws every match.
//
// The match counts are read from the app's own verdict (visible) rather than hard-coded, because the box matches whole
// words - "Video 499" finds 499, 1499, 2499, 3499, 4499 and 4990-4999, which is 15 rows, not the 11 a substring count
// would predict.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const mkRows = (n, pre) => Array.from({ length: n }, (_, i) => ({
  id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11),
  title: 'Video ' + i + ' about a fairly ordinary subject',
  ts: Date.now() - i * 60000, t: 30, dur: 600,
}));

harness(async ({ p, boot }) => {
  await p.evaluate((data) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(data));
  }, { hist: mkRows(200, 'h'), favs: mkRows(5000, 'f'), later: mkRows(50, 'l'), queue: mkRows(50, 'q') });
  await boot();
  const store = await p.evaluate(() => { const l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); return (l.favs || []).length; });
  assert.strictEqual(store, 5000, 'the fixture did not survive the boot: the store holds ' + store + ' favourites');

  const search = async (word) => {
    const t0 = Date.now();
    const out = await p.evaluate(async (word) => {
      const s = document.getElementById('libSearch');
      s.value = word;
      s.dispatchEvent(new Event('input', { bubbles: true }));
      for (let i = 0; i < 400; i++) { if ((document.getElementById('libSearchMsg') || {}).textContent) break; await new Promise((r) => setTimeout(r, 25)); }
      const rows = [...document.querySelectorAll('#favList .lib-item')];
      return {
        drawn: rows.length,
        visible: rows.filter((e) => e.offsetParent !== null).length,
        msg: (document.getElementById('libSearchMsg') || {}).textContent,
      };
    }, word);
    out.ms = Date.now() - t0;
    return out;
  };

  // Row 1: a search that matches a few draws the matches, not the 5,000.
  const few = await search('Video 499');
  assert.ok(few.visible > 0, 'the fixture matched nothing: ' + JSON.stringify(few));
  assert.ok(few.drawn < 100, 'one keystroke drew ' + few.drawn + ' rows to show ' + few.visible + ': the whole list is still being built');
  assert.strictEqual(few.drawn, few.visible, 'rows were drawn and then hidden: ' + JSON.stringify(few));

  // Row 2: the count still speaks for the store - 5,000 favourites + 200 history + 50 Watch later + 50 queued.
  const m = /^Showing (\d+) of (\d+)/.exec(few.msg || '');
  assert.ok(m, 'the summary did not read as a count: ' + JSON.stringify(few.msg));
  assert.strictEqual(Number(m[1]), few.visible, 'the summary showed ' + m[1] + ' matches while ' + few.visible + ' rows were on screen: ' + few.msg);
  assert.strictEqual(Number(m[2]), 5300, 'the summary counted ' + m[2] + ' videos, expected the store\'s 5300: ' + few.msg);

  // Row 3: a search matching more than the fold draws every match (round 324's promise). The box is cleared first,
  // because typing a second word does not re-render the list - it filters the rows the first word left - so a fresh
  // search is the only way to ask what a search matching more than 30 draws.
  await p.evaluate(async () => {
    const s = document.getElementById('libSearch');
    s.value = '';
    s.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 400));
  });
  const many = await search('Video 49');
  assert.ok(many.visible > 30, 'a search matching ' + many.visible + ' favourites stopped at the fold: ' + many.msg);
  assert.strictEqual(many.drawn, many.visible, 'the drawn rows and the visible matches disagree: ' + JSON.stringify(many));

  console.log('PASS round9882: ' + few.visible + ' matches draw ' + few.drawn + ' rows in ' + few.ms + ' ms and the summary still says "' + few.msg + '"; ' + many.visible + ' matches all drawn');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
