// Round 11333 (worker 19): "Keep only picked" leaves the picked rows (and the playing one) and its Undo wrote the queue
// snapshot back, so a row another tab queued between the clean and the undo was dropped. 9911's shape at this site.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [], later: [], favs: [{ id: 'ffffffffff1', title: 'Favourite one' }],
      queue: [{ id: 'aaaaaaaaaa1', title: 'A' }, { id: 'bbbbbbbbbbb', title: 'B' }, { id: 'ccccccccccc', title: 'C' }],
      qcur: 'aaaaaaaaaa1'
    }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(800);
  const B = await c.newPage();
  B.on('pageerror', () => {});
  await B.goto(origin + '/?cb=11333', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(800);

  const queue = (pg) => pg.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('vp-library.v1')).queue.map((r) => r.id); } catch (e) { return 'ERR'; }
  });
  const note = (pg) => pg.evaluate(() => (document.querySelector('#vpToast') || {}).textContent || '');

  const kept = await p.evaluate(() => {
    const pick = document.querySelector('#qPickBtn'); if (!pick) return 'no pick toggle';
    pick.click();
    const row = document.querySelector('#queueList .lib-item[data-vid="bbbbbbbbbbb"]');
    if (!row) return 'no row';
    const chip = [...row.querySelectorAll('button')].find((x) => /^Pick:/i.test(x.getAttribute('aria-label') || '') || /^Pick:/i.test(x.textContent || ''));
    if (!chip) return 'no pick chip';
    chip.click();
    const keep = document.querySelector('#qPickKeepBtn292');
    if (!keep) return 'no keep-only chip';
    keep.click();
    return 'clicked';
  });
  assert.equal(kept, 'clicked', 'the pick bar offers Keep only picked: ' + kept);
  await p.waitForTimeout(800);
  const afterKeep = await queue(p);
  assert.deepEqual(afterKeep, ['aaaaaaaaaa1', 'bbbbbbbbbbb'],
    'only the picked row and the playing one stay (note: "' + (await note(p)) + '"): ' + JSON.stringify(afterKeep));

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
  assert.equal((await queue(B)).length, 3, 'the other tab row is in the store');

  await p.evaluate(() => { const b = document.querySelector('.vp-undo'); if (b) b.click(); });
  await p.waitForTimeout(800);
  const after = await queue(p);
  assert.deepEqual(after, ['aaaaaaaaaa1', 'bbbbbbbbbbb', 'ccccccccccc', 'ffffffffff1'],
    'the undo puts back what the clean took and keeps the row queued since: ' + JSON.stringify(after));
  await B.close();
  console.log('PASS the Keep only picked undo keeps a row another tab queued (' + JSON.stringify(after) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });
