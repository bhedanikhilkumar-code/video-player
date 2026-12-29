// Round 11245 (worker 19): "Clear" empties the queue, and its Undo wrote the queue snapshot back, so a row another tab
// queued between the clear and the undo was dropped. Same shape as 11212 and 11240: put back exactly what the clear took,
// in the order it held, and keep whatever arrived since.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [], later: [], favs: [{ id: 'ffffffffff1', title: 'Favourite one' }],
      queue: [{ id: 'aaaaaaaaaa1', title: 'First one' }, { id: 'bbbbbbbbbbb', title: 'Second one' }], qcur: 'aaaaaaaaaa1'
    }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(800);

  const B = await c.newPage();
  B.on('pageerror', () => {});
  await B.goto(origin + '/?cb=11245', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(800);

  const queue = (pg) => pg.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('vp-library.v1')).queue.map((r) => r.id); } catch (e) { return 'ERR'; }
  });
  const note = (pg) => pg.evaluate(() => (document.querySelector('#vpToast') || {}).textContent || '');

  assert.deepEqual(await queue(p), ['aaaaaaaaaa1', 'bbbbbbbbbbb'], 'the queue starts with two rows');
  const cleared = await p.evaluate(() => { const b = document.querySelector('#clearQueueBtn'); if (!b) return 'no chip'; b.click(); return 'clicked'; });
  assert.equal(cleared, 'clicked', 'the queue card offers Clear: ' + cleared);
  /* Round 16103 (w15): Clear asks before it clears (.vp-ask-card, "Clear the queue? N videos will be removed."), which
     the guard was written before - it clicked Clear and expected an empty queue with nothing answering the question. */
  await p.waitForTimeout(400);
  const answered = await p.evaluate(() => {
    const card = Array.from(document.querySelectorAll('.vp-ask-card')).find((e) => e.offsetParent);
    if (!card) return 'no question';
    const yes = Array.from(card.querySelectorAll('button')).find((b) => /^Clear$/.test((b.innerText || '').trim()));
    if (!yes) return 'no Clear in the question';
    yes.click();
    return 'clicked';
  });
  assert.equal(answered, 'clicked', 'the question Clear asks is answered: ' + answered);
  await p.waitForTimeout(800);
  assert.deepEqual(await queue(p), [], 'Clear empties the queue (note: "' + (await note(p)) + '")');

  const queued = await B.evaluate(() => {
    const row = document.querySelector('#favList .lib-item[data-vid="ffffffffff1"]');
    if (!row) return 'no favourite row';
    const b = row.querySelector('.q-add-chip');
    if (!b) return 'no queue chip';
    b.click();
    return 'clicked';
  });
  assert.equal(queued, 'clicked', 'the other tab queues a favourite after the clear: ' + queued);
  await B.waitForTimeout(800);
  assert.deepEqual(await queue(B), ['ffffffffff1'], 'the other tab row is in the store');

  await p.evaluate(() => { const b = document.querySelector('.vp-undo'); if (b) b.click(); });
  await p.waitForTimeout(800);
  const after = await queue(p);
  assert.deepEqual(after, ['aaaaaaaaaa1', 'bbbbbbbbbbb', 'ffffffffff1'],
    'the undo puts back what the clear took and keeps the row queued since: ' + JSON.stringify(after));
  await B.close();
  console.log('PASS the Clear undo keeps a row another tab queued (' + JSON.stringify(after) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });
