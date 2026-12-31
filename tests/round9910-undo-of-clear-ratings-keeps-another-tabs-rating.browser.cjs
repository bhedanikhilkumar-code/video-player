// Round 9910 (w18): "Clear ratings" takes a snapshot of the whole store and Undo writes that snapshot back, so a
// rating given in another tab between the clear and the undo is dropped - the toast says "Ratings restored" while a
// rating made after the clear is gone.
//
// Measured with two tabs: tab A rates two videos and clears them, tab B rates a third while A's Undo is still on
// screen, and A's Undo puts the two old ratings back and takes the third with them. The fix merges the snapshot onto
// the store as it is at undo time instead of replacing it: a rating that arrived after the clear is somebody's newer
// decision and the snapshot has nothing to say about it.
//
// Mutation check: write the snapshot back with vpSafeSet475("vp-rate.v1", raw) alone and the third rating disappears.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      favs: [
        { id: 'aaaaaaaaaa1', title: 'First fav', t: 100, done: false },
        { id: 'bbbbbbbbbbb', title: 'Second fav', t: 100, done: false },
        { id: 'ccccccccccc', title: 'Third fav', t: 100, done: false }
      ],
      later: [], hist: [], queue: []
    }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);

  const B = await c.newPage();
  B.on('pageerror', () => {});
  await B.goto(origin + '/?cb=9910', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(900);

  const store = (pg) => pg.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-rate.v1') || '{}'); } catch (e) { return 'ERR'; } });
  const rateFirstRow = (pg) => pg.evaluate(() => {
    const card = document.getElementById('rateBacklogCard');
    if (!card.open) card.open = true;
    const btns = card.querySelectorAll('#rbList button');
    if (!btns.length) return false;
    btns[2].click();  // the three-star button on the first listed unrated row
    return true;
  });

  // Tab A rates two videos.
  await rateFirstRow(p);
  await p.waitForTimeout(500);
  await rateFirstRow(p);
  await p.waitForTimeout(500);
  const rated = await store(p);
  assert.equal(Object.keys(rated).length, 2, 'tab A rated two videos: ' + JSON.stringify(rated));

  // Tab A clears every rating; the Undo is on screen.
  await p.evaluate(() => { const b = document.getElementById('favClearRatedBtn'); if (b) b.click(); });
  await p.waitForTimeout(700);
  assert.deepEqual(await store(p), {}, 'the clear emptied the store');
  const hasUndo = await p.evaluate(() => !!document.querySelector('.vp-undo'));
  assert.ok(hasUndo, 'the clear offers its Undo');

  // Tab B rates the third video while that Undo is still on screen.
  const ratedThird = await B.evaluate(() => {
    const card = document.getElementById('rateBacklogCard');
    if (!card.open) card.open = true;
    const row = [...card.querySelectorAll('#rbList li')].find((li) => /Third fav/.test(li.textContent));
    if (!row) return false;
    row.querySelectorAll('button')[2].click();
    return true;
  });
  assert.ok(ratedThird, 'the third video is listed as unrated in the other tab');
  await B.waitForTimeout(600);
  const bStore = await store(B);
  const thirdId = Object.keys(bStore).find((k) => !(k in rated));
  assert.ok(thirdId, 'tab B rated a video the snapshot does not know about: ' + JSON.stringify(bStore));

  // Tab A undoes the clear.
  await p.evaluate(() => { const b = document.querySelector('.vp-undo'); if (b) b.click(); });
  await p.waitForTimeout(900);

  const after = await store(p);
  assert.equal(after[thirdId], 3,
    'the rating given in the other tab survives the undo of the clear (' + thirdId + ' missing from ' + JSON.stringify(after) + ')');
  assert.equal(Object.keys(after).length, 3, 'and the two cleared ratings are back beside it: ' + JSON.stringify(after));

  await B.close();
  console.log('PASS undoing a clear keeps a rating another tab gave after the clear');
}).catch((e) => { console.error(e); process.exitCode = 1; });
