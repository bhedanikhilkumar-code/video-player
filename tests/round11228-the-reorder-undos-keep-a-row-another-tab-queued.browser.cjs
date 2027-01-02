// Round 11228 (worker 19): the queue's reorder chips (Mix order, Reverse order, Sort by length, Sort A to Z) each wrote
// the queue snapshot back on Undo, so a row another tab queued between the reorder and the undo was dropped. This is
// round 9911's shape - the snapshot's order put back onto the queue as it is now - at four sites at once.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  await boot();
  const seed = (extra) => p.evaluate((rows) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [], later: [], favs: [{ id: 'ffffffffff1', title: 'Favourite one' }],
      queue: rows, qcur: 'aaaaaaaaaa1'
    }));
  }, extra);
  // Six rows, so a random mix almost certainly changes the order (two rows give it a 50% chance of looking unchanged)
  // and the A to Z sort has something to move.
  const ROWS = [
    { id: 'aaaaaaaaaa1', title: 'Zeta one' }, { id: 'bbbbbbbbbbb', title: 'Zulu two' }, { id: 'ccccccccccc', title: 'Alpha three' },
    { id: 'ddddddddddd', title: 'Yankee four' }, { id: 'eeeeeeeeeee', title: 'Bravo five' }, { id: 'fffffffffff', title: 'Xray six' }
  ];
  const queue = (pg) => pg.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('vp-library.v1')).queue.map((r) => r.id); } catch (e) { return 'ERR'; }
  });

  // One chip per case, each in its own boot so the seeds do not leak into each other.
  const cases = [
    { chip: '#reverseQueueBtn' },
    { chip: '#mixQueueBtn' },
    { chip: '#sortAzQueueBtn' }
  ];
  for (const cs of cases) {
    await seed(ROWS);
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(700);
    const B = await c.newPage();
    B.on('pageerror', () => {});
    await B.goto(origin + '/?cb=11228', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await B.waitForTimeout(700);

    const clicked = await p.evaluate((sel) => { const b = document.querySelector(sel); if (!b) return 'no chip'; b.click(); return 'clicked'; }, cs.chip);
    assert.equal(clicked, 'clicked', cs.chip + ' exists: ' + clicked);
    await p.waitForTimeout(800);
    const reordered = await queue(p);
    assert.notDeepEqual(reordered, ROWS.map((r) => r.id), cs.chip + ' changed the order: ' + JSON.stringify(reordered));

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
    assert.equal((await queue(B)).length, 7, 'the other tab row is in the store');

    await p.evaluate(() => { const b = document.querySelector('.vp-undo'); if (b) b.click(); });
    await p.waitForTimeout(800);
    const after = await queue(p);
    // The undo puts the queue back in the order it had, and a row queued since follows it - 9911's answer.
    const expected = ROWS.map((r) => r.id);
    assert.deepEqual(after, expected.concat(['ffffffffff1']),
      cs.chip + ' undo puts the old order back and keeps the row queued since: ' + JSON.stringify(after));
    await B.close();
    console.log('PASS ' + cs.chip + ' ' + JSON.stringify(after));
  }
  console.log('PASS the reorder undos keep a row another tab queued');
}).catch((e) => { console.error(e); process.exitCode = 1; });
