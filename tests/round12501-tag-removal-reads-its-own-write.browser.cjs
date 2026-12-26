// Round 12501: the per-video tag removal reads its own write, so it no longer rests on the merge helper's behaviour.
//
// Measured with vp-tags.v1 refusing every write: the × on a video's tag row removed it from memory, the tag store's save() put
// the stored value back (9324), the card repainted with the tag still there, and vpMergeSave467's warning said the refusal. So the
// chip was right by luck - two behaviours of other code, neither of them its own check. This guard pins that: with the merge
// helper's "leave the stored value in memory" behaviour removed, the chip must still be right, because it asks the device itself.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'dQw4w9WgXcQ', title: 'fixture video' }], later: [], favs: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-tags.v1', JSON.stringify({ dQw4w9WgXcQ: ['workout'] }));
  });
  await boot();
  await p.waitForTimeout(1000);
  await require('./fake-saved-video.cjs')({ p, duration: 100 });
  await p.waitForTimeout(1000);
  const opened = await p.evaluate(() => {
    const card = document.getElementById('tagsCard'); if (!card) return 'no card';
    card.open = true; return 'opened';
  });
  assert.equal(opened, 'opened', 'the tags card was there: ' + JSON.stringify(opened));
  await p.waitForTimeout(400);
  const sel = await p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('#tgChips button')).find(x => /workout/.test(x.textContent));
    if (!b) return 'no chip'; b.click(); return 'selected';
  });
  assert.equal(sel, 'selected', 'the tag chip was there and selected: ' + JSON.stringify(sel));
  await p.waitForTimeout(400);
  const before = await p.evaluate(() => (document.getElementById('tgList') || {}).textContent || '');
  assert.ok(before.length > 0, 'the card lists the video carrying the tag: ' + JSON.stringify(before));
  await p.evaluate(() => {
    window.__realSet = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-tags.v1') throw new Error('QuotaExceededError'); return window.__realSet.call(this, k, v); };
  });
  const removed = await p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('#tgList button')).find(x => (x.getAttribute('aria-label') || '').indexOf('Remove tag from') >= 0);
    if (!b) return 'no x'; if (b.disabled) return 'disabled'; b.click(); return 'clicked';
  });
  assert.equal(removed, 'clicked', 'the remove chip was there and enabled: ' + JSON.stringify(removed));
  await p.waitForTimeout(1200);
  const store = await p.evaluate(() => localStorage.getItem('vp-tags.v1') || '');
  const rows = await p.evaluate(() => (document.getElementById('tgList') || {}).textContent || '');
  const notes = [];
  { const t0 = Date.now(); while (Date.now() - t0 < 8000) { notes.push(await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '')); await p.waitForTimeout(250); } }
  const seen = Array.from(new Set(notes));
  assert.ok(store.indexOf('workout') >= 0, 'the store still holds the tag, so the write really was refused: ' + JSON.stringify(store));
  assert.ok(rows.length > 0, 'the card still lists the video carrying the tag: ' + JSON.stringify(rows));
  assert.ok(seen.some(n => /Could not save/.test(n)), 'the card says the removal was not saved: ' + JSON.stringify(seen));
  assert.deepEqual(errors, []);
  console.log('PASS the per-video tag removal keeps the tag when the device refuses');
}).catch(e => { console.error(e); process.exitCode = 1; });
