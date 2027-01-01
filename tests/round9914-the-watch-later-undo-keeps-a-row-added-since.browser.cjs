// Round 9914 (w18): the Watch later row's Undo wrote the whole list back as it was when the row was removed, so a row
// added from another tab between the removal and the undo was dropped - the same line 9912 fixed for the favourites row
// (lib.favs = snapFv) and 9910/9911 fixed for the rate store and a playlist sort. This is the Watch later site,
// measured: one row in Watch later, tab A removes it, another tab adds one, and A's Undo leaves only the restored row.
//
// The fix is the helper 9912 already put in place - vpRowUndo9912 puts back the one row the undo removed, at the
// position the snapshot had it, on top of the list as the store holds it now.
//
// The other tab's add is written the way saveLib writes it: Watch later has no app path that adds a row without a link
// and a load, and the point of the guard is the undo.
//
// Mutation check: put `lib.later = snapLat` back and the other tab's row disappears.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      favs: [], hist: [], queue: [],
      later: [{ id: 'aaaaaaaaaa1', title: 'A later', t: 100, done: false }]
    }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);

  const B = await c.newPage();
  B.on('pageerror', () => {});
  await B.goto(origin + '/?cb=9914', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(900);

  const ids = (pg) => pg.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('vp-library.v1')).later.map((r) => r.id); } catch (e) { return 'ERR'; }
  });

  assert.deepEqual(await ids(p), ['aaaaaaaaaa1'], 'Watch later starts with one row');

  const removed = await p.evaluate(() => {
    const row = document.querySelector('#laterList li');
    if (!row) return false;
    const b = [...row.querySelectorAll('button')].find((x) => /Remove/.test(x.textContent) || /Remove/.test(x.getAttribute('aria-label') || ''));
    if (!b) return false;
    b.click();
    return true;
  });
  assert.ok(removed, 'the row offers Remove');
  await p.waitForTimeout(800);
  assert.deepEqual(await ids(p), [], 'the row is gone from the store');
  assert.ok(await p.evaluate(() => !!document.querySelector('.vp-undo')), 'and its Undo is on screen');

  await B.evaluate(() => {
    const l = JSON.parse(localStorage.getItem('vp-library.v1'));
    l.later.push({ id: 'bbbbbbbbbbb', title: 'B later', t: 50, done: false });
    localStorage.setItem('vp-library.v1', JSON.stringify(l));
  });
  await p.waitForTimeout(600);
  assert.deepEqual(await ids(B), ['bbbbbbbbbbb'], 'the other tab added a row');

  await p.evaluate(() => { const b = document.querySelector('.vp-undo'); if (b) b.click(); });
  await p.waitForTimeout(900);

  const after = await ids(p);
  assert.ok(after.indexOf('aaaaaaaaaa1') !== -1, 'the undo puts the removed row back: ' + JSON.stringify(after));
  assert.ok(after.indexOf('bbbbbbbbbbb') !== -1,
    'and the row the other tab added is still there: ' + JSON.stringify(after));

  await B.close();
  console.log('PASS undoing a Watch later removal keeps a row another tab added since (' + JSON.stringify(after) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });
