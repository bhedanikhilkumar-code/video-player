// The queue's Filter box matched li.textContent, which includes the row's action chips, so a
// word that only a button says - "remove", "pin", "rename" - brought back every queue row even
// though no video said it. The filter now reads the part of the row that carries the video.
// Round 5565.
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

  const state = () => p.evaluate(() => {
    const ul = document.getElementById('queueList');
    const rows = [...ul.querySelectorAll('li')].filter(li => li.dataset.qi != null);
    return {
      shown: rows.filter(li => li.style.display !== 'none').map(li => li.querySelector('.lib-open').textContent.trim().slice(0, 10)),
      msg: document.getElementById('qFilterMsg297').textContent.trim()
    };
  });
  const type = async (v) => { await p.fill('#qFilter297', v); await p.waitForTimeout(400); };

  const all = await state();
  assert.equal(all.shown.length, 2, 'both queue rows start visible (' + JSON.stringify(all) + ')');

  await type('remove');
  const rem = await state();
  assert.deepEqual(rem.shown, [], 'the Remove chip does not make every row a match (' + JSON.stringify(rem) + ')');
  assert.equal(rem.msg, 'No queue rows match.', 'and the line says nothing matches');

  await type('pin');
  assert.deepEqual((await state()).shown, [], 'nor does the Pin chip');

  await type('algebra');
  const one = await state();
  assert.equal(one.shown.length, 1, 'a real title match still finds its row (' + JSON.stringify(one) + ')');
  assert.equal(one.msg, '1 of 2 shown', 'and the line counts it');

  await type('');
  assert.equal((await state()).shown.length, 2, 'clearing the filter brings the queue back');

  assert.deepEqual(errors, []);
  console.log('PASS the queue filter reads the row, not its buttons');
});
