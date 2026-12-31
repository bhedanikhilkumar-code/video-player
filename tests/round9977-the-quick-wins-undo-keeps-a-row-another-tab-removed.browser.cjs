// Round 9977 (w18): "Quick wins" queues every Watch later video whose learned length is five minutes or less in one
// tap, and its Undo wrote the queue back as it was before the add (`lib.queue = snap`), so a row another tab removed
// in between came back - the toast said "Queue restored" and restored a queue that was never the person's. Same class
// as 9910, 9911, 9912, 9914, 9916, 9971, 9975 and 9976.
//
// The other tab's removal goes through the app's own path - the queue row's own Remove chip - so this guard measures
// the undo alone.
//
// Mutation check: put `lib.queue = snap` back and the row the other tab removed returns.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    // Quick wins needs a learned length of five minutes or less, which lives on the history row.
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [{ id: 'ssssssssss1', title: 'Short one', ts: 3, t: 0, dur: 120, done: false },
             { id: 'ssssssssss2', title: 'Short two', ts: 2, t: 0, dur: 200, done: false }],
      favs: [],
      queue: [{ id: 'qqqqqqqqqq1', title: 'Already queued' }],
      later: [{ id: 'ssssssssss1', title: 'Short one' }, { id: 'ssssssssss2', title: 'Short two' }]
    }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);

  const B = await c.newPage();
  B.on('pageerror', () => {});
  await B.goto(origin + '/?cb=9977', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(900);

  const queue = (pg) => pg.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('vp-library.v1')).queue.map((r) => r.id); } catch (e) { return 'ERR'; }
  });

  assert.deepEqual(await queue(p), ['qqqqqqqqqq1'], 'the queue starts with one row');

  const added = await p.evaluate(() => {
    const b = document.querySelector('#laterQuickBtn');
    if (!b) return 'no chip';
    b.click();
    return 'clicked';
  });
  assert.equal(added, 'clicked', 'the Watch later card offers Quick wins: ' + added);
  await p.waitForTimeout(900);
  assert.deepEqual(await queue(p), ['qqqqqqqqqq1', 'ssssssssss1', 'ssssssssss2'], 'the chip queued both short videos');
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
  assert.deepEqual(await queue(B), ['ssssssssss1', 'ssssssssss2'], 'the other tab row is gone from the store');

  await p.evaluate(() => { const b = document.querySelector('.vp-undo'); if (b) b.click(); });
  await p.waitForTimeout(900);

  const after = await queue(p);
  assert.deepEqual(after, [],
    'the undo takes out the rows this add put in and does not bring back the row the other tab removed: ' + JSON.stringify(after));

  await B.close();
  console.log('PASS the Quick wins queue undo keeps a row another tab removed (' + JSON.stringify(after) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });
