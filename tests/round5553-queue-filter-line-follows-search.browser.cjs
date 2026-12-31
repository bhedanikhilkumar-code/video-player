// The queue's Filter box (round 297) reports its own count under the box, but that line was
// only rewritten when the queue filter itself ran. Typing in the library search box hides
// queue rows through the other filter (round 5541), so the line went stale: one row on
// screen under "3 of 3 shown". And when every row its own word matched was hidden by the
// library search, it said "No queue rows match." about a row that does match. The line now
// follows the library search, and counts what is really shown. Round 5553.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, secs) => ({ id, title: t, ts: now - secs * 1000, dur: secs });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [mk('aaaaaaaaaa1', 'Zebra one', 10), mk('aaaaaaaaaa2', 'Alpha two', 30), mk('aaaaaaaaaa3', 'Beta three', 50)],
      favs: [], later: [], hist: []
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(300);

  const state = () => p.evaluate(() => ({
    qf: document.getElementById('qFilterMsg297').textContent.trim(),
    lib: document.getElementById('libSearchMsg').textContent.trim(),
    rows: [...document.getElementById('queueList').children].filter(li => li.style.display !== 'none' && !li.querySelector('.lib-empty')).length
  }));

  // the queue filter first, then the library search that hides some of its rows
  await p.fill('#qFilter297', 'a');
  await p.waitForTimeout(400);
  let s = await state();
  assert.equal(s.qf, '3 of 3 shown', 'all three rows match the queue word (' + s.qf + ')');

  await p.fill('#libSearch', 'zebra');
  await p.waitForTimeout(400);
  s = await state();
  assert.equal(s.rows, 1, 'the library search leaves one queue row');
  assert.equal(s.qf, '1 of 3 shown', 'the queue line follows the search and counts what is shown (' + s.qf + ')');

  // clearing the library search brings the queue filter line back up to its own count
  await p.fill('#libSearch', '');
  await p.waitForTimeout(400);
  s = await state();
  assert.equal(s.rows, 3, 'every row is back');
  assert.equal(s.qf, '3 of 3 shown', 'and the queue line follows that too (' + s.qf + ')');

  // a queue word whose only row the search hides is not reported as "no rows match"
  await p.fill('#libSearch', 'zebra');
  await p.waitForTimeout(400);
  await p.fill('#qFilter297', 'beta');
  await p.waitForTimeout(400);
  s = await state();
  assert.equal(s.rows, 0, 'the beta row is hidden by the search');
  assert.notEqual(s.qf, 'No queue rows match.', 'the line does not deny a row that does match (' + s.qf + ')');
  assert.equal(s.qf, '0 of 3 shown', 'it says nothing is shown (' + s.qf + ')');

  // and a word that really matches nothing keeps the old wording
  await p.fill('#qFilter297', 'zzzqqq');
  await p.waitForTimeout(400);
  s = await state();
  assert.equal(s.qf, 'No queue rows match.', 'a word with no match still says so (' + s.qf + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the queue Filter line follows the library search and counts what is shown');
});
