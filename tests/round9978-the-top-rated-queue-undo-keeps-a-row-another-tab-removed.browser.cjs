// Round 9978 (w18): the three "add every matching row" chips on the library cards - Queue top rated from Watch later,
// Queue all unwatched favourites, Queue top rated from favourites - each queue a batch in one tap and each Undo wrote
// the queue back as it was before the add (`lib.queue = snap`), so a row another tab removed in between came back.
// Same class as 9910, 9911, 9912, 9914, 9916, 9971, 9975, 9976 and 9977.
//
// This guard drives the Watch later rated chip and asserts the two-tab case; round9978's static test asserts the other
// two handlers were repaired with it.
//
// Mutation check: put `lib.queue = snap` back and the row the other tab removed returns.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-rate.v1', JSON.stringify({ rrrrrrrrrr1: 5, rrrrrrrrrr2: 4 }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [], favs: [],
      queue: [{ id: 'qqqqqqqqqq1', title: 'Already queued' }],
      later: [{ id: 'rrrrrrrrrr1', title: 'Rated five' }, { id: 'rrrrrrrrrr2', title: 'Rated four' }]
    }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);

  const B = await c.newPage();
  B.on('pageerror', () => {});
  await B.goto(origin + '/?cb=9978', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(900);

  const queue = (pg) => pg.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('vp-library.v1')).queue.map((r) => r.id); } catch (e) { return 'ERR'; }
  });

  assert.deepEqual(await queue(p), ['qqqqqqqqqq1'], 'the queue starts with one row');

  const added = await p.evaluate(() => {
    const b = document.querySelector('#laterQueueTopBtn');
    if (!b) return 'no chip';
    b.click();
    return 'clicked';
  });
  assert.equal(added, 'clicked', 'the Watch later card offers Queue top rated: ' + added);
  await p.waitForTimeout(900);
  assert.deepEqual(await queue(p), ['qqqqqqqqqq1', 'rrrrrrrrrr1', 'rrrrrrrrrr2'], 'the chip queued both rated rows');
  assert.ok(await p.evaluate(() => !!document.querySelector('.vp-undo')), 'and its Undo is on screen');

  const removed = await B.evaluate(() => {
    const row = document.querySelector('#queueList .lib-item[data-vid="qqqqqqqqqq1"]');
    if (!row) return 'no row';
    const b = [...row.querySelectorAll('button')].find((x) => /Remove/.test(x.textContent) || /Remove/.test(x.getAttribute('aria-label') || ''));
    if (!b) return 'no remove chip';
    b.click();
    return 'clicked';
  });
  assert.equal(removed, 'clicked', 'the other tab removes the row that was already queued: ' + removed);
  await B.waitForTimeout(900);
  assert.deepEqual(await queue(B), ['rrrrrrrrrr1', 'rrrrrrrrrr2'], 'the other tab row is gone from the store');

  await p.evaluate(() => { const b = document.querySelector('.vp-undo'); if (b) b.click(); });
  await p.waitForTimeout(900);

  const after = await queue(p);
  assert.deepEqual(after, [],
    'the undo takes out the rows this add put in and does not bring back the row the other tab removed: ' + JSON.stringify(after));

  await B.close();
  console.log('PASS the top-rated queue undo keeps a row another tab removed (' + JSON.stringify(after) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });
