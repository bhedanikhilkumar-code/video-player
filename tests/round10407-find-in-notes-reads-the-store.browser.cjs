// Round 10407: find-in-notes reads the store on every query, it does not hold a copy of it.
//
// The multi-reader seam: vp-notes.v1 is read by the notes box, by find-in-notes and by the import/restore path. This guard
// holds the second reader to reading through. Measured first: with results on screen for two notes, a write through the notes
// box changes the visible result line itself ("alpha note" becomes "alpha note changed") without a new query, a query for the
// new word finds it, and deleting the note through the box leaves the search saying "No notes match." while the store drops
// the entry.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid00000001', title: 'vid one' }, { id: 'vid00000002', title: 'vid two' }], later: [], favs: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ vid00000001: 'alpha note', vid00000002: 'beta note' }));
  });
  await boot();
  await p.waitForTimeout(1200);
  await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
  await p.evaluate(() => { const o = document.querySelector('#queueList .lib-open'); if (o) o.click(); });
  await p.waitForTimeout(1400);
  const find = async (q) => { await p.evaluate((query) => { const i = document.getElementById('noteFindIn'); i.value = query; i.dispatchEvent(new Event('input')); }, q); await p.waitForTimeout(800); };
  const state = () => p.evaluate(() => ({
    out: (document.getElementById('noteFindOut') || {}).textContent.replace(/\s+/g, ' '),
    msg: (document.getElementById('noteFindMsg') || {}).textContent,
    store: localStorage.getItem('vp-notes.v1') || ''
  }));

  await find('note');
  const first = await state();
  assert.ok(first.out.indexOf('alpha note') >= 0 && first.out.indexOf('beta note') >= 0, 'both notes are found: ' + JSON.stringify(first.out.slice(0, 90)));

  // write through the notes box while those results are on screen
  await p.evaluate(() => { const b = document.getElementById('noteBox'); b.value = 'alpha note changed'; b.dispatchEvent(new Event('input')); });
  await p.waitForTimeout(1400);
  const written = await state();
  assert.ok(written.store.indexOf('alpha note changed') >= 0, 'the store holds the write: ' + JSON.stringify(written.store.slice(0, 80)));
  assert.ok(written.out.indexOf('alpha note changed') >= 0, 'the visible result follows the write, without a new query: ' + JSON.stringify(written.out.slice(0, 90)));

  // and the search finds the new word
  await find('changed');
  const queried = await state();
  assert.ok(queried.out.indexOf('alpha note changed') >= 0 && queried.out.indexOf('beta note') < 0, 'a query for the new word finds only the note that has it: ' + JSON.stringify(queried.out.slice(0, 90)));

  // delete through the box: the search must not keep showing the note
  await p.evaluate(() => { const b = document.getElementById('noteBox'); b.value = ''; b.dispatchEvent(new Event('input')); });
  await p.waitForTimeout(1400);
  const deleted = await state();
  assert.ok(deleted.store.indexOf('alpha note') < 0, 'the store drops the deleted note: ' + JSON.stringify(deleted.store.slice(0, 80)));
  assert.ok(deleted.out.indexOf('alpha note') < 0, 'the search stops showing the deleted note: ' + JSON.stringify(deleted.out.slice(0, 90)));

  assert.deepEqual(errors, []);
  console.log('PASS find-in-notes reads the store rather than a copy');
}).catch(e => { console.error(e); process.exitCode = 1; });
