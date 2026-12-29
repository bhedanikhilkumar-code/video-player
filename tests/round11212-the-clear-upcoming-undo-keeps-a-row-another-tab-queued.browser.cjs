// Round 11212 (worker 19): "Clear upcoming" removes every queue row after the playing one and its Undo wrote the queue
// snapshot back, so a row another tab queued between the clear and the undo was dropped - the other side of 11210's
// coin, and the same lost-update family 9910-9980/11105 fixed for the add-shaped undos.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [], later: [], favs: [{ id: 'ffffffffff1', title: 'Favourite one' }],
      queue: [{ id: 'aaaaaaaaaa1', title: 'Playing now' }, { id: 'bbbbbbbbbbb', title: 'Next one' }, { id: 'ccccccccccc', title: 'After that' }],
      qcur: 'aaaaaaaaaa1'
    }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);

  const B = await c.newPage();
  B.on('pageerror', () => {});
  await B.goto(origin + '/?cb=11212', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(900);

  const queue = (pg) => pg.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('vp-library.v1')).queue.map((r) => r.id); } catch (e) { return 'ERR'; }
  });
  const note = (pg) => pg.evaluate(() => (document.querySelector('#vpToast') || {}).textContent || '');

  assert.deepEqual(await queue(p), ['aaaaaaaaaa1', 'bbbbbbbbbbb', 'ccccccccccc'], 'the queue starts with the three seeded rows');

  const cleared = await p.evaluate(() => {
    const b = document.querySelector('#clearUpcomingBtn');
    if (!b) return 'no chip';
    b.click();
    return 'clicked';
  });
  assert.equal(cleared, 'clicked', 'the queue card offers Clear upcoming: ' + cleared);
  await p.waitForTimeout(900);
  const afterClear = await queue(p);
  assert.deepEqual(afterClear, ['aaaaaaaaaa1'],
    'Clear upcoming removes the rows after the playing one (the note was "' + (await note(p)) + '"): ' + JSON.stringify(afterClear));

  const queued = await B.evaluate(() => {
    const row = document.querySelector('#favList .lib-item[data-vid="ffffffffff1"]');
    if (!row) return 'no favourite row';
    const b = row.querySelector('.q-add-chip');
    if (!b) return 'no queue chip';
    b.click();
    return 'clicked';
  });
  assert.equal(queued, 'clicked', 'the other tab queues a favourite after the clear: ' + queued);
  await B.waitForTimeout(900);
  assert.deepEqual(await queue(B), ['aaaaaaaaaa1', 'ffffffffff1'], 'the other tab row is in the store');

  await p.evaluate(() => { const b = document.querySelector('.vp-undo'); if (b) b.click(); });
  await p.waitForTimeout(900);
  const after = await queue(p);
  assert.deepEqual(after, ['aaaaaaaaaa1', 'bbbbbbbbbbb', 'ccccccccccc', 'ffffffffff1'],
    'the undo puts back the rows Clear upcoming removed and keeps the row the other tab queued: ' + JSON.stringify(after));
  await B.close();
  console.log('PASS the Clear upcoming undo keeps a row another tab queued (' + JSON.stringify(after) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });
