// Round 11240 (worker 19): "Keep next 10" trims the queue past the kept ten, and its Undo wrote the whole queue snapshot
// back, so a row another tab queued between the trim and the undo was dropped. 9912's shape for a removal: the rows it
// took go back at the places they held, and whatever arrived since stays.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  await boot();
  const ROWS = [{ id: 'aaaaaaaaaa1', title: 'Playing now' }].concat(
    Array.from({ length: 12 }, (_, i) => ({ id: 'v' + String(i + 1).padStart(10, '0'), title: 'Row ' + (i + 1) }))
  );
  await p.evaluate((rows) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [], later: [], favs: [{ id: 'ffffffffff1', title: 'Favourite one' }], queue: rows, qcur: 'aaaaaaaaaa1'
    }));
  }, ROWS);
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(800);

  const B = await c.newPage();
  B.on('pageerror', () => {});
  await B.goto(origin + '/?cb=11240', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(800);

  const queue = (pg) => pg.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('vp-library.v1')).queue.map((r) => r.id); } catch (e) { return 'ERR'; }
  });
  const note = (pg) => pg.evaluate(() => (document.querySelector('#vpToast') || {}).textContent || '');

  assert.equal((await queue(p)).length, 13, 'the queue starts with thirteen rows');
  const clicked = await p.evaluate(() => { const b = document.querySelector('#qKeepBtn'); if (!b) return 'no chip'; b.click(); return 'clicked'; });
  assert.equal(clicked, 'clicked', 'the queue card offers Keep next 10: ' + clicked);
  await p.waitForTimeout(800);
  const trimmed = await queue(p);
  assert.equal(trimmed.length, 11, 'Keep next 10 leaves the playing row and the next ten (note: "' + (await note(p)) + '"): ' + JSON.stringify(trimmed));

  const queued = await B.evaluate(() => {
    const row = document.querySelector('#favList .lib-item[data-vid="ffffffffff1"]');
    if (!row) return 'no favourite row';
    const b = row.querySelector('.q-add-chip');
    if (!b) return 'no queue chip';
    b.click();
    return 'clicked';
  });
  assert.equal(queued, 'clicked', 'the other tab queues a favourite after the trim: ' + queued);
  await B.waitForTimeout(800);
  assert.equal((await queue(B)).length, 12, 'the other tab row is in the store');

  await p.evaluate(() => { const b = document.querySelector('.vp-undo'); if (b) b.click(); });
  await p.waitForTimeout(800);
  const after = await queue(p);
  const expected = ROWS.map((r) => r.id).concat(['ffffffffff1']);
  assert.deepEqual(after, expected,
    'the undo puts the trimmed rows back where they were and keeps the row queued since: ' + JSON.stringify(after));
  await B.close();
  console.log('PASS the Keep next 10 undo keeps a row another tab queued (' + after.length + ' rows)');
}).catch((e) => { console.error(e); process.exitCode = 1; });
