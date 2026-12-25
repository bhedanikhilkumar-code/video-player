// Round 9980 (w18): five more bulk queue undos - Queue favourites, the search "add all hits" chip and the three
// card-level "add all" chips that use the same add list - each wrote the queue snapshot back on Undo, so a row another
// tab removed in between came back. Same class as 9910-9979.
//
// This guard drives Queue favourites; a source ratchet counts the snapshot-assign undos left in the bundle so the rest
// of this round's repair is held too.
//
// Mutation check: put `lib.queue = snap` back and the row the other tab removed returns.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [],
      favs: [{ id: 'ffffffffff1', title: 'Favourite one', done: false }, { id: 'ffffffffff2', title: 'Favourite two', done: false }],
      later: [],
      queue: [{ id: 'qqqqqqqqqq1', title: 'Already queued' }]
    }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);

  const B = await c.newPage();
  B.on('pageerror', () => {});
  await B.goto(origin + '/?cb=9980', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(900);

  const queue = (pg) => pg.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('vp-library.v1')).queue.map((r) => r.id); } catch (e) { return 'ERR'; }
  });

  assert.deepEqual(await queue(p), ['qqqqqqqqqq1'], 'the queue starts with one row');
  const added = await p.evaluate(() => {
    const b = document.querySelector('#favQueueBtn');
    if (!b) return 'no chip';
    b.click();
    return 'clicked';
  });
  assert.equal(added, 'clicked', 'the favourites card offers Queue favourites: ' + added);
  await p.waitForTimeout(900);
  assert.deepEqual(await queue(p), ['qqqqqqqqqq1', 'ffffffffff1', 'ffffffffff2'], 'the chip queued both favourites');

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
  assert.deepEqual(await queue(B), ['ffffffffff1', 'ffffffffff2'], 'the other tab row is gone from the store');

  await p.evaluate(() => { const b = document.querySelector('.vp-undo'); if (b) b.click(); });
  await p.waitForTimeout(900);
  const after = await queue(p);
  assert.deepEqual(after, [],
    'the undo takes out the rows this add put in and does not bring back the row the other tab removed: ' + JSON.stringify(after));
  await B.close();
  console.log('PASS the favourites queue undo keeps a row another tab removed (' + JSON.stringify(after) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });
