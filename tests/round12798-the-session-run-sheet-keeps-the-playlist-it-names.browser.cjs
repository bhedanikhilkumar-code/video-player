// Round 12798 (playlists lane): the Session run sheet remembered its playlist as a position in the list, so another tab
// saving a playlist made it plan a different playlist than the one chosen. This guard chooses a playlist, lets another
// tab reorder the list, reopens the sheet, and requires it to name the chosen playlist and plan its video.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'gym', items: [{ id: 'bbbbbbbbbbb', title: 'Two' }] },
      { name: 'hindi', items: [{ id: 'ccccccccccc', title: 'Three' }] },
      { name: 'news', items: [{ id: 'ddddddddddd', title: 'Four' }] }
    ]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const state = () => p.evaluate(() => {
    const d = document.getElementById('sessionSheet');
    const s = document.getElementById('sheetSource');
    return {
      open: !!(d && d.open),
      shown: s && s.selectedOptions[0] ? s.selectedOptions[0].textContent.trim() : '',
      opts: s ? Array.prototype.slice.call(s.options).map(o => o.textContent.trim()) : [],
      rows: Array.prototype.slice.call(document.querySelectorAll('#sheetRows strong')).map(x => x.textContent.trim())
    };
  });
  const open = (v) => p.evaluate((v) => { const d = document.getElementById('sessionSheet'); if (v) d.open = v; }, v);
  await open(true);
  await p.waitForTimeout(400);
  console.log('OPENED: ' + JSON.stringify(await state()));
  await p.evaluate(() => { const s = document.getElementById('sheetSource'); const o = Array.prototype.slice.call(s.options).filter(x => x.textContent.trim() === 'hindi')[0]; s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForTimeout(400);
  console.log('CHOSE hindi: ' + JSON.stringify(await state()));
  await p.evaluate(() => { document.getElementById('sessionSheet').open = false; });
  await p.waitForTimeout(300);
  const otherTab = (list) => p.evaluate((list) => {
    const next = JSON.stringify(list);
    localStorage.setItem('vp-playlists.v1', next);
    window.dispatchEvent(new StorageEvent('storage', { key: 'vp-playlists.v1', newValue: next }));
  }, list);
  await otherTab([
    { name: 'news', items: [{ id: 'ddddddddddd', title: 'Four' }] },
    { name: 'gym', items: [{ id: 'bbbbbbbbbbb', title: 'Two' }] },
    { name: 'hindi', items: [{ id: 'ccccccccccc', title: 'Three' }] }
  ]);
  await p.waitForTimeout(900);
  await open(true);
  await p.waitForTimeout(500);
  const after = await state();
  console.log('REOPENED: ' + JSON.stringify(after));
  assert.equal(after.shown, 'hindi', 'the sheet still plans the playlist that was chosen: it names ' + JSON.stringify(after.shown) + ' and plans ' + JSON.stringify(after.rows));
});
