// Round 8268: the Watched chip told a person the mark changed whether or not the library write landed. On a device that
// refuses that write the note said "Marked as watched" or "Marked as not watched" and the chip flipped its own label,
// so the same claim was made twice - and the next open showed the old state. Round 8267 fixed the two list toggles the
// same way; this is the third chip of that shape. This test refuses the library write in both directions and then
// re-opens the app to prove the mark really did not move.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const ID = 'aaaaaaaaaaa';
  const seed = (done) => p.evaluate((d) => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ favs: [], later: [], queue: [], hist: [{ id: 'aaaaaaaaaaa', title: 'Known Song', ts: Date.now(), done: d }], playlists: {} }));
  }, done);
  const openVideo = async () => {
    await p.evaluate(() => { document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=aaaaaaaaaaa'; document.getElementById('loadBtn').click(); });
    await p.locator('#controls').waitFor({ state: 'visible' });
    await p.waitForTimeout(400);
  };
  const refuse = () => p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-library.v1') throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
  });
  const read = () => p.evaluate(() => {
    let hist = [];
    try { hist = (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist) || []; } catch (e) { hist = []; }
    const el = document.getElementById('watchedBtn');
    const row = hist.filter((x) => x && x.id === 'aaaaaaaaaaa')[0];
    return {
      note: (document.getElementById('vpToast') || {}).textContent || '',
      chip: el ? el.textContent : '(no #watchedBtn)',
      done: row ? !!row.done : null
    };
  });

  // 1. marking a video watched, with the write refused
  await boot();
  await seed(false);
  await boot();
  await openVideo();
  await refuse();
  await p.evaluate(() => { const b = document.getElementById('watchedBtn'); if (b) b.click(); });
  await p.waitForTimeout(300);
  const mark = await read();
  assert.equal(mark.done, false, 'the write really was refused, so the stored row is still unwatched: ' + JSON.stringify(mark));
  assert.doesNotMatch(mark.note, /Marked as watched/, 'the note does not claim the mark landed: ' + JSON.stringify(mark));
  assert.match(mark.note, /Could not save/, 'and it says the save did not land: ' + JSON.stringify(mark));
  assert.match(mark.chip, /Mark as watched/, 'the chip still offers to mark it: ' + JSON.stringify(mark));

  // 2. undoing the mark, with the write refused
  await boot();
  await seed(true);
  await boot();
  await openVideo();
  await refuse();
  await p.evaluate(() => { const b = document.getElementById('watchedBtn'); if (b) b.click(); });
  await p.waitForTimeout(300);
  const undo = await read();
  assert.equal(undo.done, true, 'the undo write really was refused, so the row is still watched: ' + JSON.stringify(undo));
  assert.doesNotMatch(undo.note, /Marked as not watched/, 'the note does not claim the undo landed: ' + JSON.stringify(undo));
  assert.match(undo.note, /Could not save/, 'and it says the save did not land: ' + JSON.stringify(undo));
  assert.match(undo.chip, /Watched - tap to undo/, 'the chip still offers the undo: ' + JSON.stringify(undo));

  // 3. a fresh open, with real storage again: the stored mark is what shows
  await boot();
  await openVideo();
  const after = await read();
  assert.equal(after.done, true, 'after a fresh open the row is still watched: ' + JSON.stringify(after));
  assert.match(after.chip, /Watched - tap to undo/, 'and the chip agrees with it: ' + JSON.stringify(after));

  assert.deepEqual(errors, []);
  console.log('PASS a refused watched write says so, leaves the chip alone in both directions, and the stored mark survives a fresh open');
}).catch(e => { console.error(e); process.exitCode = 1; });
