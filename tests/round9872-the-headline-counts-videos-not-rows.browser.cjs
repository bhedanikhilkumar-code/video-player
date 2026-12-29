// Round 9872 (w15): the library search said "Showing 16 of 16" over ten saved videos.
//
// Continue watching is a second view of videos that are also in Recently watched, and the summary counted rows
// across every list - so each unfinished video was counted twice, and the headline told a person they had more
// videos than the store holds. Measured on the base: ten saved videos, six of them unfinished, search "Video" ->
// "Showing 16 of 16 - Continue watching 6 - History 10".
//
// Row 1 is the defect: ten videos, six unfinished, one search - the headline must say ten.
// Row 2 is the control: ten videos with nothing to continue, so no row is counted twice and the same sentence has
// to read ten there too. It passes before the fix as well, which is what makes row 1 a measurement of the double
// count rather than of the sentence's shape.
// Row 3 keeps the parts: each list's own count is still true, so "Continue watching 6" and "History 10" stay.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const mkRows = (n, unfinished) => Array.from({ length: n }, (_, i) => ({
  id: ('h' + i.toString(36) + 'abcdefghijklmnop').slice(0, 11),
  title: 'Video ' + i,
  ts: Date.now() - i * 60000,
  t: unfinished ? 30 : 0,
  dur: 600,
  done: !unfinished,
}));

harness(async ({ p, boot }) => {
  const seed = (rows) => p.evaluate((rows) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: rows, favs: [], later: [], queue: [] }));
  }, rows);
  const search = async (word) => {
    await p.evaluate((word) => { const s = document.getElementById('libSearch'); s.value = word; s.dispatchEvent(new Event('input', { bubbles: true })); }, word);
    await p.waitForTimeout(400);
    return p.evaluate(() => (document.getElementById('libSearchMsg') || {}).textContent);
  };

  // Row 1: ten videos, six of them unfinished.
  await seed(mkRows(10, true));
  await boot();
  const withContinue = await search('Video');
  const m1 = /^Showing (\d+) of (\d+)/.exec(withContinue || '');
  assert.ok(m1, 'the search summary did not read as a count: ' + JSON.stringify(withContinue));
  assert.strictEqual(Number(m1[1]), 10, 'ten saved videos read "Showing ' + m1[1] + '" in: ' + withContinue);
  assert.strictEqual(Number(m1[2]), 10, 'ten saved videos read "of ' + m1[2] + '" in: ' + withContinue);

  // Row 3: the parts still name each list, with its own true count.
  assert.ok(/Continue watching 6/.test(withContinue), 'the Continue watching part went missing: ' + withContinue);
  assert.ok(/History 10/.test(withContinue), 'the History part went missing: ' + withContinue);

  // Row 2: the control - nothing to continue, so no video is counted twice.
  await seed(mkRows(10, false));
  await boot();
  const noContinue = await search('Video');
  const m2 = /^Showing (\d+) of (\d+)/.exec(noContinue || '');
  assert.ok(m2, 'the control search summary did not read as a count: ' + JSON.stringify(noContinue));
  assert.strictEqual(Number(m2[1]), 10, 'the control read "Showing ' + m2[1] + '" in: ' + noContinue);
  assert.strictEqual(Number(m2[2]), 10, 'the control read "of ' + m2[2] + '" in: ' + noContinue);

  console.log('PASS round9872: ten saved videos read "Showing 10 of 10" with six of them in Continue watching, and the parts still name each list');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
