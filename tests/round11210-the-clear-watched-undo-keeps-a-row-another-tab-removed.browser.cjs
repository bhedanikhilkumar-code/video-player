// Round 11210 (worker 19): "Clear watched" removes every queue row before the one playing, and its Undo wrote the
// queue snapshot back, so a row another tab removed in between came back with it while the note said "Queue restored".
// This is the removal-shaped member of the family 9910-9980/11105 fixed for the add-shaped undos: the take-back has to
// put back exactly the rows the action removed, at the places they held, and leave everything else as the store has it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    // qcur is the row the app boots its queue place on (round 292's adoption reads it), so the queue opens with the
    // playing row on B and A is the one row "Clear watched" has to take.
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [], later: [], favs: [],
      queue: [{ id: 'aaaaaaaaaa1', title: 'Played one' }, { id: 'bbbbbbbbbbb', title: 'Playing now' }, { id: 'ccccccccccc', title: 'Next one' }],
      qcur: 'bbbbbbbbbbb'
    }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);

  const B = await c.newPage();
  B.on('pageerror', () => {});
  await B.goto(origin + '/?cb=11210', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(900);

  const queue = (pg) => pg.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('vp-library.v1')).queue.map((r) => r.id); } catch (e) { return 'ERR'; }
  });
  const note = (pg) => pg.evaluate(() => (document.querySelector('#vpToast') || {}).textContent || '');

  assert.deepEqual(await queue(p), ['aaaaaaaaaa1', 'bbbbbbbbbbb', 'ccccccccccc'], 'the queue starts with the three seeded rows');

  const cleared = await p.evaluate(() => {
    const b = document.querySelector('#clearPlayedBtn');
    if (!b) return 'no chip';
    b.click();
    return 'clicked';
  });
  assert.equal(cleared, 'clicked', 'the queue card offers Clear watched: ' + cleared);
  await p.waitForTimeout(900);
  const afterClear = await queue(p);
  assert.deepEqual(afterClear, ['bbbbbbbbbbb', 'ccccccccccc'],
    'Clear watched removes the row before the playing one (the note was "' + (await note(p)) + '"; if it says no watched '
    + 'videos, the seeding of the playing row is what to fix, not the chip): ' + JSON.stringify(afterClear));

  const removed = await B.evaluate(() => {
    const row = document.querySelector('#queueList .lib-item[data-vid="ccccccccccc"]');
    if (!row) return 'no row';
    const b = [...row.querySelectorAll('button')].find((x) => /Remove/.test(x.textContent) || /Remove/.test(x.getAttribute('aria-label') || ''));
    if (!b) return 'no remove chip';
    b.click();
    return 'clicked';
  });
  assert.equal(removed, 'clicked', 'the other tab removes the row after the playing one: ' + removed);
  await B.waitForTimeout(900);
  assert.deepEqual(await queue(B), ['bbbbbbbbbbb'], 'the other tab row is gone from the store');

  await p.evaluate(() => { const b = document.querySelector('.vp-undo'); if (b) b.click(); });
  await p.waitForTimeout(900);
  const after = await queue(p);
  assert.deepEqual(after, ['aaaaaaaaaa1', 'bbbbbbbbbbb'],
    'the undo puts back the row Clear watched removed and does not bring back the row the other tab removed: ' + JSON.stringify(after));
  // Second case: the same undo when the queue has no room for the row. Round 9913's rule for this lane - an undo that
  // cannot happen says so rather than evicting something to make room, and it does not print its done message. The queue
  // refills between the clear and the undo because the other tab adds a row, which is the state a person can reach.
  const rows = [
    { id: 'aaaaaaaaaa1', title: 'Played one' }, { id: 'bbbbbbbbbbb', title: 'Playing now' },
    ...Array.from({ length: 48 }, (_, i) => ({ id: 'p' + String(i).padStart(10, '0'), title: 'Row ' + i }))
  ];
  await p.evaluate((q) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [], later: [], favs: [{ id: 'ffffffffff1', title: 'Favourite one' }], queue: q, qcur: 'bbbbbbbbbbb'
    }));
  }, rows);
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);
  const B2 = await c.newPage();
  B2.on('pageerror', () => {});
  await B2.goto(origin + '/?cb=11210-full', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B2.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B2.waitForTimeout(900);
  await p.evaluate(() => document.querySelector('#clearPlayedBtn').click());
  await p.waitForTimeout(900);
  assert.equal((await queue(p)).length, 49, 'the clear left 49 rows');
  const queued = await B2.evaluate(() => {
    const row = document.querySelector('#favList .lib-item[data-vid="ffffffffff1"]');
    if (!row) return 'no favourite row';
    const b = row.querySelector('.q-add-chip');
    if (!b) return 'no queue chip';
    b.click();
    return 'clicked';
  });
  assert.equal(queued, 'clicked', 'the other tab queues a favourite into the full queue: ' + queued);
  await B2.waitForTimeout(900);
  assert.equal((await queue(B2)).length, 50, 'the queue is full again at 50');
  await p.evaluate(() => { const b = document.querySelector('.vp-undo'); if (b) b.click(); });
  await p.waitForTimeout(900);
  const full = await queue(p);
  assert.equal(full.length, 50, 'the undo did not force a 51st row in: ' + full.length);
  assert.ok(!full.includes('aaaaaaaaaa1'), 'the row the clear removed is not put back while there is no room: ' + JSON.stringify(full));
  const said = await note(p);
  assert.ok(/queue is full/i.test(said), 'the note says why the row did not come back: "' + said + '"');
  assert.ok(!/Queue restored/.test(said), 'and it does not claim the queue was restored: "' + said + '"');
  await B2.close();
  await B.close();
  console.log('PASS the Clear watched undo keeps a row another tab removed (' + JSON.stringify(after) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });
