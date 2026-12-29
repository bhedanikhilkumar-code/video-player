// The queue's Filter box hid the rows that did not match but left the matching word plain, so a
// filtered queue read like a shorter queue - unlike the library search, which marks the run it
// matched. The queue filter marks it the same way, without moving the row.
// Round 5566.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t) => ({ id, title: t, ts: now - 60000, dur: 300 });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [], favs: [], later: [],
      queue: [mk('qqqqqqqqq01', 'Algebra basics'), mk('qqqqqqqqq02', 'Trigonometry intro')]
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForTimeout(500);

  // Round 8441: an unpainted row reports its 160px placeholder, so "the row keeps its height" was
  // comparing two placeholders. The row is scrolled into view and left to paint before it is measured.
  const state = () => p.evaluate(async () => {
    const li = [...document.querySelectorAll('#queueList li')].find(l => l.dataset.qi === '0');
    li.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 200));
    const marks = [...li.querySelectorAll('.qhl5565')];
    return {
      h: Math.round(li.getBoundingClientRect().height),
      marks: marks.map(m => m.textContent),
      inline: marks.every(m => getComputedStyle(m).display === 'inline'),
      openW: Math.round(li.querySelector('.lib-open').getBoundingClientRect().width),
      text: li.querySelector('.lib-open').textContent.trim()
    };
  });
  const type = async (v) => { await p.fill('#qFilter297', v); await p.waitForTimeout(400); };

  const before = await state();
  assert.deepEqual(before.marks, [], 'no marks before filtering');

  await type('algebra');
  const after = await state();
  assert.deepEqual(after.marks, ['Algebra'], 'the matched run is marked (' + JSON.stringify(after) + ')');
  assert.ok(after.inline, 'the mark stays inline so it hugs the word');
  assert.equal(after.text, 'Algebra basics', 'the row still reads the same');
  // Round 8441: the row's own height cannot move for a mark - 200px of padding on the mark leaves it
  // unchanged, because the row is sized by its thumbnail - so comparing the row with itself could not
  // fail. The claim that matters is that the mark takes the height of the text it sits in instead of
  // standing in a box of its own, and that one does fail when the mark is made a block.
  const hug = await p.evaluate(() => {
    const m = document.querySelector('#queueList .qhl5565');
    return { mark: Math.round(m.getBoundingClientRect().height), host: Math.round(m.parentNode.getBoundingClientRect().height) };
  });
  assert.ok(Math.abs(hug.mark - hug.host) <= 3, 'the mark is the height of the text it sits in (' + hug.mark + ' vs ' + hug.host + ')');

  await type('trig');
  const other = await p.evaluate(() => [...document.querySelectorAll('#queueList li')].filter(l => l.style.display !== 'none').map(l => [...l.querySelectorAll('.qhl5565')].map(m => m.textContent)));
  assert.deepEqual(other, [['Trig']], 'moving the filter moves the mark with it');

  await type('');
  const cleared = await p.evaluate(() => document.querySelectorAll('.qhl5565').length);
  assert.equal(cleared, 0, 'clearing the filter clears the marks');

  assert.deepEqual(errors, []);
  console.log('PASS the queue filter marks the run it matched');
});
