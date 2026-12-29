// Probe: the queue's length sort Undo writes the queue snapshot back, so a row another tab queued between the sort and
// the undo is dropped.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [{ id: 'aaaaaaaaaa1', title: 'A', dur: 60 }, { id: 'bbbbbbbbbbb', title: 'B', dur: 600 },
             { id: 'ccccccccccc', title: 'C', dur: 300 }, { id: 'ddddddddddd', title: 'D', dur: 120 }],
      later: [], favs: [{ id: 'ffffffffff1', title: 'Favourite one' }],
      queue: [{ id: 'aaaaaaaaaa1', title: 'A' }, { id: 'bbbbbbbbbbb', title: 'B' },
              { id: 'ccccccccccc', title: 'C' }, { id: 'ddddddddddd', title: 'D' }],
      qcur: 'aaaaaaaaaa1'
    }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(800);
  const B = await c.newPage();
  B.on('pageerror', () => {});
  await B.goto(origin + '/?cb=lensort', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(800);
  const queue = (pg) => pg.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('vp-library.v1')).queue.map((r) => r.id); } catch (e) { return 'ERR'; }
  });
  const note = (pg) => pg.evaluate(() => (document.querySelector('#vpToast') || {}).textContent || '');

  const sorted = await p.evaluate(() => {
    const b = document.querySelector('#sortLenQueueBtn');
    if (!b) return 'no sort chip';
    b.click();
    return 'clicked';
  });
  assert.equal(sorted, 'clicked', 'the queue offers the length sort: ' + sorted);
  await p.waitForTimeout(800);
  const afterSort = await queue(p);
  assert.deepEqual(afterSort, ['aaaaaaaaaa1', 'ddddddddddd', 'ccccccccccc', 'bbbbbbbbbbb'],
    'shortest first after the playing row (note: "' + (await note(p)) + '"): ' + JSON.stringify(afterSort));

  const queued = await B.evaluate(() => {
    const row = document.querySelector('#favList .lib-item[data-vid="ffffffffff1"]');
    if (!row) return 'no favourite row';
    const b = row.querySelector('.q-add-chip');
    if (!b) return 'no queue chip';
    b.click();
    return 'clicked';
  });
  assert.equal(queued, 'clicked', 'the other tab queues a favourite: ' + queued);
  await B.waitForTimeout(800);

  await p.evaluate(() => { const b = document.querySelector('.vp-undo'); if (b) b.click(); });
  await p.waitForTimeout(800);
  const after = await queue(p);
  assert.deepEqual(after, ['aaaaaaaaaa1', 'bbbbbbbbbbb', 'ccccccccccc', 'ddddddddddd', 'ffffffffff1'],
    'the undo puts the old order back and keeps the row queued since: ' + JSON.stringify(after));
  await B.close();
  console.log('PASS the length sort undo keeps a row another tab queued (' + JSON.stringify(after) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });
