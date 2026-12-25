// Round 9319: the Select panel says what a move actually did, instead of counting zero.
//
// Ticking videos that were already in the other list and pressing "Move to the other list" emptied the list you were
// looking at and said "Moved 0": the rows already over there were taken out of this list without being counted, so the
// count that reached the note was zero and the note was wrong about what had happened. Nothing moved is a state now,
// and it says what the person can see - the videos were already in the other list and are no longer in this one. The
// count that is the news lives inside its own sentence ("Moved 2"), so each language puts the number where it belongs.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = (favs, later) => p.evaluate(({ favs, later }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs, later, hist: [] }));
  }, { favs, later });
  const lists = () => p.evaluate(() => {
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { favs: (lib.favs || []).map(x => x.id), later: (lib.later || []).map(x => x.id) };
  });
  const toast = () => p.evaluate(() => (document.getElementById('vpToast') || {}).textContent.replace(/\s+/g, ' ').replace(/Undo \(Alt\+Z\)$/, '').trim());
  const moveAll = () => p.evaluate(async () => {
    document.getElementById('selBtn').click();
    await new Promise(r => setTimeout(r, 300));
    document.getElementById('selAll').click();
    await new Promise(r => setTimeout(r, 300));
    document.getElementById('selMove').click();
    await new Promise(r => setTimeout(r, 800));
  });

  // Every ticked video is already in Watch later: the move empties favourites, and says so.
  await seed([{ id: 'fff00000001', title: 'one' }, { id: 'fff00000002', title: 'two' }],
             [{ id: 'fff00000001', title: 'one' }, { id: 'fff00000002', title: 'two' }]);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await moveAll();
  const note = await toast();
  assert.equal(note, 'Nothing was moved - those videos were already in the other list, and they are no longer in this one.', 'the note names the state and what happened: ' + note);
  assert.doesNotMatch(note, /Moved 0/, 'and never counts zero: ' + note);
  assert.deepEqual(await lists(), { favs: [], later: ['fff00000001', 'fff00000002'] }, 'favourites emptied, Watch later unchanged: ' + JSON.stringify(await lists()));

  // Undo puts both lists back, because the move did change them.
  await p.evaluate(() => { const u = document.querySelector('#vpToast .vp-undo'); if (u) u.click(); });
  await p.waitForTimeout(700);
  assert.deepEqual(await lists(), { favs: ['fff00000001', 'fff00000002'], later: ['fff00000001', 'fff00000002'] }, 'Undo restores the selection: ' + JSON.stringify(await lists()));

  // A video that is only in favourites really moves: the count is the news, inside its own sentence.
  await seed([{ id: 'fff00000001', title: 'one' }], []);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await moveAll();
  assert.equal(await toast(), 'Moved 1', 'one moved video reads as one: ' + await toast());
  assert.deepEqual(await lists(), { favs: [], later: ['fff00000001'] }, 'and the video is in Watch later now: ' + JSON.stringify(await lists()));

  assert.deepEqual(errors, []);
  console.log('PASS the Select panel says what a move did, in the plural, the singular and the nothing case');
}).catch(e => { console.error(e); process.exitCode = 1; });
