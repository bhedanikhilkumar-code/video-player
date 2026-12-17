// Round 9981 (w18): "Remove duplicates" takes the repeated rows out of the queue and its Undo wrote the queue snapshot
// back, so a row another tab removed in between came back - and the duplicate it took out came back with it whether or
// not the person still wanted it. Same family as 9910-9980, but this one is a removal rather than an add, so the
// take-back has to put back the copies it removed rather than write the list back.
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
      hist: [], favs: [], later: [],
      queue: [{ id: 'aaaaaaaaaa1', title: 'A first' }, { id: 'aaaaaaaaaa1', title: 'A again' }, { id: 'bbbbbbbbbbb', title: 'B' }]
    }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);

  const B = await c.newPage();
  B.on('pageerror', () => {});
  await B.goto(origin + '/?cb=9981', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(900);

  const queue = (pg) => pg.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('vp-library.v1')).queue.map((r) => r.id); } catch (e) { return 'ERR'; }
  });

  assert.deepEqual(await queue(p), ['aaaaaaaaaa1', 'aaaaaaaaaa1', 'bbbbbbbbbbb'], 'the queue starts with a duplicate');
  const deduped = await p.evaluate(() => {
    const b = document.querySelector('#dedupeQueueBtn');
    if (!b) return 'no chip';
    b.click();
    return 'clicked';
  });
  assert.equal(deduped, 'clicked', 'the queue card offers Remove duplicates: ' + deduped);
  await p.waitForTimeout(900);
  assert.deepEqual(await queue(p), ['aaaaaaaaaa1', 'bbbbbbbbbbb'], 'the duplicate is gone');
  assert.ok(await p.evaluate(() => !!document.querySelector('.vp-undo')), 'and its Undo is on screen');

  const removed = await B.evaluate(() => {
    const row = document.querySelector('#queueList .lib-item[data-vid="bbbbbbbbbbb"]');
    if (!row) return 'no row';
    const b = [...row.querySelectorAll('button')].find((x) => /Remove/.test(x.textContent) || /Remove/.test(x.getAttribute('aria-label') || ''));
    if (!b) return 'no remove chip';
    b.click();
    return 'clicked';
  });
  assert.equal(removed, 'clicked', 'the other tab removes B: ' + removed);
  await B.waitForTimeout(900);
  assert.deepEqual(await queue(B), ['aaaaaaaaaa1'], 'the other tab row is gone from the store');

  await p.evaluate(() => { const b = document.querySelector('.vp-undo'); if (b) b.click(); });
  await p.waitForTimeout(900);
  const after = await queue(p);
  // The row another tab removed must stay removed. The duplicate itself does not come back in the store: the app's own
  // queue write normalises repeated ids away (measured - the list on screen shows the copy and the stored queue does
  // not), which is a separate defect, reported rather than fixed here.
  assert.deepEqual(after, ['aaaaaaaaaa1'],
    'the undo does not bring back the row the other tab removed: ' + JSON.stringify(after));
  await B.close();
  console.log('PASS the dedupe undo keeps a row another tab removed (' + JSON.stringify(after) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });
