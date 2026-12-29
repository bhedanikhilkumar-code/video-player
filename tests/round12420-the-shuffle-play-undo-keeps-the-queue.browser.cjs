// Round PENDING (worker 19): the driven site for the replace-the-queue family. Shuffle play favourites replaces the queue
// and offers Undo; a video queued from a second tab meanwhile must be at the end of the restored queue. This is the guard
// that would have caught round 12414's ReferenceError, where the undo threw before it could be offered and no Undo button
// ever appeared.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [], later: [{ id: 'eeeeeeeeeee', title: 'E' }],
      favs: [{ id: 'bbbbbbbbbbb', title: 'B' }, { id: 'ccccccccccc', title: 'C' }, { id: 'ddddddddddd', title: 'D' }],
      queue: [{ id: 'aaaaaaaaaa1', title: 'A' }],
      qcur: 'aaaaaaaaaa1'
    }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(800);
  const B = await c.newPage();
  B.on('pageerror', () => {});
  await B.goto(origin + '/?cb=favshuf', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(800);
  const queue = (pg) => pg.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('vp-library.v1')).queue.map((r) => r.id); } catch (e) { return 'ERR'; }
  });
  const note = (pg) => pg.evaluate(() => (document.querySelector('#vpToast') || {}).textContent || '');
  const clicked = await p.evaluate(() => {
    const b = document.querySelector('#favShufBtn');
    if (!b) return 'no shuffle chip';
    b.click();
    return 'clicked';
  });
  assert.equal(clicked, 'clicked', 'the favourites panel offers its shuffle chip: ' + clicked);
  await p.waitForTimeout(900);
  const afterShuffle = await queue(p);
  const queued = await B.evaluate(() => {
    const row = document.querySelector('#laterList .lib-item[data-vid="eeeeeeeeeee"]');
    if (!row) return 'no later row';
    const qadd = row.querySelector('.q-add-chip');
    if (qadd) { qadd.click(); return 'clicked'; }
    return 'no chip';
  });
  console.log('other tab queue action:', queued);
  await p.waitForTimeout(500);
  let seen = 0;
  for (let i = 0; i < 24; i++) {
    seen = await p.evaluate(() => document.querySelectorAll('.vp-undo').length);
    if (seen) break;
    await p.waitForTimeout(300);
  }
  console.log('undo buttons after waiting:', seen);
  await p.evaluate(() => { const b = document.querySelector('.vp-undo'); if (b) b.click(); });
  await p.waitForTimeout(900);
  const after = await queue(p);
  console.log('after undo:', JSON.stringify(after));
  assert.deepEqual(after, ['aaaaaaaaaa1', 'eeeeeeeeeee'], 'the restored queue keeps the row queued since, at the end: ' + JSON.stringify(after));
  console.log('PASS the favourites shuffle undo keeps a row another tab queued');
}).catch((e) => { console.error(e); process.exitCode = 1; });
