// Round PENDING (worker 19), removal family: the queue options row's Clear queue wrote the queue snapshot back, so a row
// another tab queued between the clear and the undo was dropped. The playing video sits outside the queue here on purpose,
// so this guard is about what the Undo restores and not about whether Clear keeps the playing row.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [], later: [], favs: [{ id: 'ffffffffff1', title: 'Favourite one' }],
      queue: [{ id: 'bbbbbbbbbbb', title: 'B' }, { id: 'ccccccccccc', title: 'C' }],
      qcur: 'aaaaaaaaaa1'
    }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(800);
  const B = await c.newPage();
  B.on('pageerror', () => {});
  await B.goto(origin + '/?cb=clear273', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(800);
  const queue = (pg) => pg.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('vp-library.v1')).queue.map((r) => r.id); } catch (e) { return 'ERR'; }
  });
  const note = (pg) => pg.evaluate(() => (document.querySelector('#vpToast') || {}).textContent || '');

  const cleared = await p.evaluate(() => {
    const chip = document.querySelector('#qClearBtn273');
    if (!chip) return 'no clear chip';
    chip.click();
    return 'clicked';
  });
  assert.equal(cleared, 'clicked', 'the queue options row offers Clear queue: ' + cleared);
  await p.waitForTimeout(800);
  assert.deepEqual(await queue(p), [], 'Clear empties the waiting queue (note: "' + (await note(p)) + '")');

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
  assert.deepEqual(await queue(B), ['ffffffffff1'], 'the other tab row is in the store');

  await p.evaluate(() => { const b = document.querySelector('.vp-undo'); if (b) b.click(); });
  await p.waitForTimeout(800);
  const after = await queue(p);
  assert.deepEqual(after, ['bbbbbbbbbbb', 'ccccccccccc', 'ffffffffff1'],
    'the undo puts the cleared rows back and keeps the row queued since: ' + JSON.stringify(after));
  await B.close();
  console.log('PASS the Clear queue chip undo keeps a row another tab queued (' + JSON.stringify(after) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });
