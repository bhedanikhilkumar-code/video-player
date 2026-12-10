// The queue's own Filter box only knew plain text, so is:short typed there said "No queue rows
// match." while the queue held a five minute video - the app knows that word in its search box.
// An operator in the Filter box is now answered by the same predicate the search box uses, and
// only the plain words are marked.
// Round 5579.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, secs) => ({ id, title: t, ts: now - 60000, dur: secs });
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], later: [],
      queue: [mk('qqqqqqqqq01', 'Algebra basics', 45), mk('qqqqqqqqq02', 'Trigonometry intro', 900)] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForTimeout(500);

  const state = () => p.evaluate(() => {
    const rows = [...document.querySelectorAll('#queueList li')].filter(l => l.dataset.qi != null);
    return {
      shown: rows.filter(l => l.style.display !== 'none').map(l => l.querySelector('.lib-open').textContent.trim().slice(0, 10)),
      marks: rows.map(l => [...l.querySelectorAll('.qhl5565')].map(m => m.textContent)),
      msg: document.getElementById('qFilterMsg297').textContent.trim()
    };
  });
  const type = async (v) => { await p.fill('#qFilter297', v); await p.waitForTimeout(450); };

  await type('is:short');
  const short = await state();
  assert.deepEqual(short.shown, ['Algebra ba'], 'is:short finds the five minute row (' + JSON.stringify(short) + ')');
  assert.deepEqual(short.marks, [[], []], 'the operator itself is not marked in the row');

  await type('is:long');
  const long = await state();
  assert.deepEqual(long.shown, ['Trigonomet'], 'is:long finds the twenty-five minute row (' + JSON.stringify(long) + ')');

  await type('algebra is:short');
  const both = await state();
  assert.deepEqual(both.shown, ['Algebra ba'], 'a word and an operator work together (' + JSON.stringify(both) + ')');
  assert.deepEqual(both.marks[0], ['Algebra'], 'the word is still marked');

  await type('algebra is:long');
  assert.deepEqual((await state()).shown, [], 'the word and the operator must both hold');

  await type('algebra');
  const plain = await state();
  assert.deepEqual(plain.shown, ['Algebra ba'], 'a plain word still filters by the row text (' + JSON.stringify(plain) + ')');
  assert.equal(plain.msg, '1 of 2 shown', 'and the line still counts it');

  await type('zzzz');
  assert.equal((await state()).msg, 'No queue rows match.', 'a word that matches nothing still says so');

  assert.deepEqual(errors, []);
  console.log('PASS the queue filter knows the search operators');
});
