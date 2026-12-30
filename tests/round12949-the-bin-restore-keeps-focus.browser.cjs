// Round 12949 (w19): restoring a row in the bin keeps focus in the panel - the next row's Restore, or Close when none is left,
// and the same row again when the device refuses the write.
//
// The bin's Restore chip is repainted away by the restore it triggers, so the browser dropped focus to the document: a
// keyboard user who restored a video landed outside the panel with nothing said, while another row was still sitting
// there. Focus goes to the next row's Restore chip, and with no row left, to the panel's own Close button. A refused write
// repaints too, and there the row stays - focus goes back to that row's chip, so the person is still standing where the
// retry is and the round does not move focus unconditionally.
const assert = require('node:assert');
const seed = (rows) => `(() => {
  const now = Date.now();
  localStorage.clear();
  localStorage.setItem('vp-tour.v1', '1');
  localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  localStorage.setItem('vp-bin.v1', JSON.stringify(${JSON.stringify(rows)}.map((r, i) => ({ list: r.list, at: now - (i + 1) * 3600000, item: { id: r.id, title: r.title } }))));
  window.__setItem12944 = Storage.prototype.setItem;
})()`;
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const read = () => p.evaluate(() => {
    const a = document.activeElement;
    return { rows: document.querySelectorAll('#binList .bin-row').length, id: a ? a.id : '', label: a ? (a.getAttribute('aria-label') || a.textContent || '') : '', tag: a ? a.tagName : 'none' };
  });
  const press = (i) => p.evaluate(async (n) => {
    const chip = document.querySelectorAll('#binList .bin-row button')[n];
    chip.focus();
    chip.click();
    await new Promise((r) => setTimeout(r, 400));
  }, i);

  await p.evaluate(seed([
    { list: 'favs', id: 'binkfocus01', title: 'Alpha clip' },
    { list: 'later', id: 'binkfocus02', title: 'Beta clip' }
  ]));
  await boot();
  await p.evaluate(async () => { document.getElementById('binBtn').click(); await new Promise((r) => setTimeout(r, 400)); });

  await press(0);
  const first = await read();
  assert.equal(first.rows, 1, 'one row is left after the restore: ' + JSON.stringify(first));
  assert.match(first.label, /Beta clip/, 'focus lands on the Restore chip of the row still in the bin, not on the document: ' + JSON.stringify(first));

  await press(0);
  const last = await read();
  assert.equal(last.rows, 0, 'the bin is empty after the last restore: ' + JSON.stringify(last));
  assert.equal(last.id, 'binClose', 'with no row left, focus lands on the panel Close button, not on the document: ' + JSON.stringify(last));

  // the refused write: the row stays, so the person stays on it
  await p.evaluate(seed([{ list: 'favs', id: 'binkfocus03', title: 'Gamma clip' }]));
  await p.reload({ waitUntil: 'load' });
  await boot();
  await p.evaluate(async () => {
    document.getElementById('binBtn').click();
    await new Promise((r) => setTimeout(r, 400));
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-library.v1') throw new DOMException('QuotaExceededError', 'QuotaExceededError'); return window.__setItem12944.call(this, k, v); };
  });
  await press(0);
  const refused = await read();
  assert.equal(refused.rows, 1, 'a refused write leaves the row in the bin: ' + JSON.stringify(refused));
  assert.match(refused.label, /Gamma clip/, 'and focus goes back to that row\'s own chip, where the retry is: ' + JSON.stringify(refused));
  console.log('PASS restoring a bin row keeps focus in the panel, refused write included');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
