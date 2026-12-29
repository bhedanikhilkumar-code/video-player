// Round 9971 (w18): the History row's Remove undo wrote the whole list back as it was when the row was removed
// (`lib.hist = snapH`), so a row another tab removed in between came back - the toast said "History restored" and
// restored more than it removed. Same class as 9910 (the rate store), 9911 (playlist sorts), 9912 (favourites and
// queue rows) and 9914 (the Watch later row); history was the last of the library row undos still restoring a whole
// list, and the helper the others use is already here.
//
// The other tab's removal goes through the app's own path - the row's own Remove chip - so this guard measures the
// undo alone.
//
// Mutation check: put `lib.hist = snapH` back and the row the other tab removed returns.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [{ id: 'aaaaaaaaaa1', title: 'A watched', ts: 3, t: 0, dur: 0, done: true },
             { id: 'bbbbbbbbbbb', title: 'B watched', ts: 2, t: 0, dur: 0, done: true },
             { id: 'ccccccccccc', title: 'C watched', ts: 1, t: 0, dur: 0, done: true }],
      favs: [], later: [], queue: []
    }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);

  const B = await c.newPage();
  B.on('pageerror', () => {});
  await B.goto(origin + '/?cb=9971', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(900);

  const ids = (pg) => pg.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('vp-library.v1')).hist.map((r) => r.id); } catch (e) { return 'ERR'; }
  });
  const removeRow = (pg, id) => pg.evaluate((vid) => {
    const row = document.querySelector('#histList .lib-item[data-vid="' + vid + '"]');
    if (!row) return 'no row';
    const b = [...row.querySelectorAll('button')].find((x) => /Remove/.test(x.textContent) || /Remove/.test(x.getAttribute('aria-label') || ''));
    if (!b) return 'no remove chip';
    b.click();
    return 'clicked';
  }, id);

  assert.deepEqual(await ids(p), ['aaaaaaaaaa1', 'bbbbbbbbbbb', 'ccccccccccc'], 'the history starts with three rows');

  assert.equal(await removeRow(p, 'aaaaaaaaaa1'), 'clicked', 'this tab removes the first row');
  await p.waitForTimeout(800);
  assert.deepEqual(await ids(p), ['bbbbbbbbbbb', 'ccccccccccc'], 'the first row is gone from the store');
  assert.ok(await p.evaluate(() => !!document.querySelector('.vp-undo')), 'and its Undo is on screen');

  assert.equal(await removeRow(B, 'ccccccccccc'), 'clicked', 'the other tab removes the last row');
  await B.waitForTimeout(800);
  assert.deepEqual(await ids(B), ['bbbbbbbbbbb'], 'the other tab row is gone from the store');

  await p.evaluate(() => { const b = document.querySelector('.vp-undo'); if (b) b.click(); });
  await p.waitForTimeout(900);

  const after = await ids(p);
  assert.ok(after.indexOf('aaaaaaaaaa1') !== -1, 'the undo puts the row this tab removed back: ' + JSON.stringify(after));
  assert.deepEqual(after, ['aaaaaaaaaa1', 'bbbbbbbbbbb'],
    'and it does not bring back the row the other tab removed: ' + JSON.stringify(after));

  await B.close();
  console.log('PASS the history undo keeps a row another tab removed (' + JSON.stringify(after) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });
