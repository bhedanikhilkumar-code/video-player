// Round 12936 (w19): pressing a "Cleared recently" chip keeps focus in the page - the next chip, or the list that came back.
//
// The chip that offers a cleared list back is rebuilt away by its own repaint, so the browser drops focus to the document
// and a keyboard user who restores a list lands at the top of the page with nothing said. Focus goes to the next chip
// still offering a clear back, and with none left, to the heading of the list that just came back.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-clear-restore.v1', JSON.stringify({
      hist: { at: now - 3600000, total: 2, rows: [{ id: 'foc1' }, { id: 'foc2' }] },
      queue: { at: now - 3600000, total: 1, rows: [{ id: 'foc3' }] }
    }));
  });
  await boot();
  const first = await p.evaluate(async () => {
    const chip = document.querySelector('#clearRestore9378 [data-restore9378="hist"]');
    chip.focus();
    chip.click();
    await new Promise((r) => setTimeout(r, 300));
    const a = document.activeElement;
    return { key: a && a.dataset ? a.dataset.restore9378 : null, tag: a ? a.tagName : 'none', id: a ? a.id : '', left: document.querySelectorAll('#clearRestore9378 [data-restore9378]').length };
  });
  assert.equal(first.left, 1, 'one clear is still offered after the History one is taken: ' + JSON.stringify(first));
  assert.equal(first.key, 'queue', 'focus lands on the chip still offering a clear back, not on the document: ' + JSON.stringify(first));
  const second = await p.evaluate(async () => {
    const chip = document.querySelector('#clearRestore9378 [data-restore9378="queue"]');
    chip.focus();
    chip.click();
    await new Promise((r) => setTimeout(r, 300));
    const a = document.activeElement;
    return { tag: a ? a.tagName : 'none', id: a ? a.id : '', left: document.querySelectorAll('#clearRestore9378 [data-restore9378]').length };
  });
  assert.equal(second.left, 0, 'no clear is left to offer: ' + JSON.stringify(second));
  assert.equal(second.id, 'lhQueue', 'with no chip left, focus lands on the heading of the list that came back: ' + JSON.stringify(second));
  console.log('PASS pressing a cleared-recently chip keeps focus in the page');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
