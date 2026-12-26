// Round 12839 (queue lane): the queue's undo of a snapshot restore is measured as a property, not counted by name.
// The snapshot card's Restore writes the snapshot over the queue and offers an Undo. That Undo put back the queue it had
// captured before the restore (`lib.queue = prevQ`), which throws away anything another tab wrote in between - the same
// class the ratchet at tests/round11239 counts, under a name the ratchet cannot see. So this guard does what another tab
// does: it writes a row straight into the store, then presses Undo, and requires that row to still be there.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [
      { id: 'aaaaaaaaaaa', title: 'One' }, { id: 'bbbbbbbbbbb', title: 'Two' }, { id: 'ccccccccccc', title: 'Three' }],
      favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const storeOrder = () => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map(x => x.title); } catch (e) { return ['unreadable']; } });

  // 1. Save the queue as a snapshot, then move a row so restoring it is a change.
  await p.evaluate(() => { const b = document.getElementById('snapSave269'); if (b) b.click(); });
  await p.waitForTimeout(300);
  await p.evaluate(() => { const b = Array.prototype.slice.call(document.querySelectorAll('#queueList .q-move button')).filter(x => (x.getAttribute('aria-label') || '').indexOf('Move down') >= 0)[0]; if (b) b.click(); });
  await p.waitForTimeout(500);
  const moved = await storeOrder();
  console.log('MOVED: ' + JSON.stringify(moved));
  assert.deepEqual(moved, ['Two', 'One', 'Three'], 'the queue moved off the snapshot before the restore: ' + JSON.stringify(moved));

  // 2. Restore the snapshot: the queue becomes the snapshot again and an Undo is offered.
  await p.evaluate(() => { const c = document.querySelector('#snapList269 .chip'); if (c) c.click(); });
  await p.waitForTimeout(600);
  const restored = await storeOrder();
  const hasUndo = await p.evaluate(() => !!document.querySelector('#vpToast .vp-undo'));
  console.log('RESTORED: ' + JSON.stringify(restored) + ' undo=' + hasUndo);
  assert.deepEqual(restored, ['One', 'Two', 'Three'], 'Restore put the snapshot back: ' + JSON.stringify(restored));
  assert.ok(hasUndo, 'the restore offers an Undo, so the guard can press it');

  // 3. Another tab writes a row into the store while the Undo is live.
  await p.evaluate(() => {
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    lib.queue = (lib.queue || []).concat([{ id: 'ddddddddddd', title: 'Four' }]);
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  });
  const foreign = await storeOrder();
  console.log('FOREIGN: ' + JSON.stringify(foreign));
  assert.deepEqual(foreign, ['One', 'Two', 'Three', 'Four'], 'the other tab row is in the store before the Undo: ' + JSON.stringify(foreign));

  // 4. Press Undo. It must put back the order it took away AND keep the row it never saw.
  await p.evaluate(() => { const b = document.querySelector('#vpToast .vp-undo'); if (b) b.click(); });
  await p.waitForTimeout(700);
  const after = await storeOrder();
  const dom = await p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('#queueList .lib-open')).map(x => (x.textContent || '').trim().slice(0, 8)));
  console.log('AFTER-UNDO: store ' + JSON.stringify(after) + ' dom ' + JSON.stringify(dom));
  assert.ok(after.indexOf('Four') >= 0, 'the Undo keeps the row another tab wrote while it was live: the store reads ' + JSON.stringify(after));
  assert.deepEqual(after.slice(0, 3), ['Two', 'One', 'Three'], 'the Undo also puts back the order the restore took away: the store reads ' + JSON.stringify(after));
});
