// has:reason (round 364) read favourites and Watch later only. A reason travels with the
// row: queueing a favourite or Watch later video copies it onto the queue row (round 7381)
// and archiving copies the whole row onto the shelf (round 388), so a queue or archived row
// could show its "reason" line while has:reason hid it and -has:reason kept it. Every row
// that can carry the line is read now. Round 5625.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, secs) => ({ id, title: t, ts: now - secs * 1000, dur: secs });
    const q1 = mk('q1111111111', 'Queue with a reason', 5); q1.why = 'for the exam';
    const f1 = mk('cccccccccc1', 'Favourite with a reason', 30); f1.why = 'rewatch';
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [q1, mk('q2222222222', 'Queue without one', 6)],
      later: [mk('aaaaaaaaaa1', 'Later without one', 10)],
      favs: [f1],
      hist: []
    }));
    localStorage.setItem('vp-archive388.v1', JSON.stringify([{ id: 'rrrrrrrrrr1', title: 'Archived with a reason', why: 'parked for later', archTs: now }]));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(400);

  const shown = (sel) => p.evaluate((s) => {
    const ul = document.querySelector(s);
    if (!ul) return null;
    return [...ul.children]
      .filter(li => li.style.display !== 'none' && !li.querySelector('.lib-empty'))
      .map(li => (((li.querySelector('.lib-open') || {}).textContent || '').split('\u{1F4AD}')[0]).trim());
  }, sel);
  const msg = () => p.evaluate(() => document.getElementById('libSearchMsg').textContent.trim());
  const type = async (v) => { await p.fill('#libSearch', v); await p.waitForTimeout(450); };

  // The reason is on screen before the search, so the operator has to find that row.
  assert.match(await p.evaluate(() => (document.querySelector('#queueList li') || {}).textContent || ''), /for the exam/, 'the queue row shows its saved reason');

  await type('has:reason');
  assert.deepEqual(await shown('#queueList'), ['Queue with a reason'], 'has:reason finds the queue row that shows a reason (' + JSON.stringify(await shown('#queueList')) + ')');
  assert.deepEqual(await shown('#favList'), ['Favourite with a reason'], 'and the favourite that carries one');
  assert.deepEqual(await shown('#laterList'), [], 'a Watch later row without a reason stays out');
  assert.match(await msg(), /Queue 1/, 'the summary counts the queue match (' + await msg() + ')');
  const arch = await shown('#archList388');
  assert.deepEqual(arch, ['Archived with a reason'], 'and the archived row that carries one (' + JSON.stringify(arch) + ')');

  await type('-has:reason');
  assert.deepEqual(await shown('#queueList'), ['Queue without one'], '-has:reason leaves the queue reason out (' + JSON.stringify(await shown('#queueList')) + ')');
  assert.deepEqual(await shown('#favList'), [], 'and the favourite with a reason out');

  await type('');
  // The queue's own Filter box reads the same operator.
  await p.fill('#qFilter297', 'has:reason');
  await p.waitForTimeout(500);
  assert.deepEqual(await shown('#queueList'), ['Queue with a reason'], 'the queue Filter box finds the row by its reason too (' + JSON.stringify(await shown('#queueList')) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS has:reason reads the reason on queue and archived rows too');
});
