// Round 12411: the last two moment writers that left the list disagreeing with the device when the store refused a write.
//
// Measured with vp-marks.v1 refusing every write:
//   - adding a moment drew the row anyway ("0:00 - first") with vp-marks.v1 still null, so a moment that does not exist sat
//     in the list until the next load took it away;
//   - deleting a moment took the row away while the store still held it, so a moment that does exist looked deleted.
// The clear (9816), the shift (11329) and the rename (12303) all put their change back on a refusal; these two did not.
const assert = require('node:assert/strict');
// Round 17143 (w11): this counted rows by counting the ▶ glyph in the list's text, and the row stopped carrying that
// glyph (measured: the list reads " 0:05 · intro🔗"), so the guard went red on the base with the moment sitting right
// there. It counts the list's own rows in the page instead, which is what the sentence always meant.
const rows = (p) => p.evaluate(() => { const m = document.getElementById('markList'); return m ? [...m.children].filter((c) => !c.classList.contains('mark-x')).length : 0; });
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'dQw4w9WgXcQ', title: 'fixture video' }], later: [], favs: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-marks.v1', JSON.stringify({ dQw4w9WgXcQ: [{ t: 5, name: 'intro' }] }));
  });
  await boot();
  await p.waitForTimeout(1000);
  await require('./fake-saved-video.cjs')({ p, duration: 100 });
  await p.waitForTimeout(800);
  await p.evaluate(() => {
    window.__realSet = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-marks.v1') throw new Error('QuotaExceededError'); return window.__realSet.call(this, k, v); };
  });

  // Add: the prompt is answered, the write is refused, and the moment must not appear.
  await p.evaluate(() => { const b = document.getElementById('markAddBtn'); if (b) b.click(); });
  await p.waitForTimeout(900);
  const answeredAdd = await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg'); if (!bg) return 'no prompt';
    const inp = bg.querySelector('input'); if (!inp) return 'no input';
    inp.value = 'first'; inp.dispatchEvent(new Event('input'));
    const ok = Array.from(bg.querySelectorAll('button')).find(b => /save|ok|done/i.test(b.textContent));
    if (!ok) return 'buttons: ' + Array.from(bg.querySelectorAll('button')).map(b => b.textContent).join('|');
    ok.click(); return 'answered';
  });
  await p.waitForTimeout(1200);
  const afterAdd = await p.evaluate(() => (document.getElementById('markList') || {}).textContent || '');
  const storeAdd = await p.evaluate(() => localStorage.getItem('vp-marks.v1') || '');
  assert.equal(answeredAdd, 'answered', 'the add prompt was answered: ' + JSON.stringify(answeredAdd));
  assert.ok(storeAdd.indexOf('first') < 0, 'the store has no such moment, so the write really was refused: ' + JSON.stringify(storeAdd));
  assert.ok(afterAdd.indexOf('first') < 0, 'a refused add leaves no moment in the list: ' + JSON.stringify(afterAdd));
  assert.equal(await rows(p), 1, 'the list still holds the one moment the device holds: ' + JSON.stringify(afterAdd));

  // Delete: the write is refused, and the moment must stay on the list because it is still on the device.
  await p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('#markList button')).find(x => x.textContent.trim() === '\u2715');
    if (b) b.click();
  });
  await p.waitForTimeout(1200);
  const afterDel = await p.evaluate(() => (document.getElementById('markList') || {}).textContent || '');
  const storeDel = await p.evaluate(() => localStorage.getItem('vp-marks.v1') || '');
  const noteDel = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.ok(storeDel.indexOf('intro') >= 0, 'the store still holds the moment, so the delete really was refused: ' + JSON.stringify(storeDel));
  assert.ok(afterDel.indexOf('intro') >= 0, 'a refused delete leaves the moment in the list: ' + JSON.stringify(afterDel));
  assert.equal(await rows(p), 1, 'and the list still has exactly that one moment: ' + JSON.stringify(afterDel));
  assert.ok(/Could not save/.test(noteDel), 'the card says the delete was refused: ' + JSON.stringify(noteDel));

  // A refused delete must not land later: with the store writing again, the next save must not carry the deletion away.
  await p.evaluate(() => { Storage.prototype.setItem = window.__realSet; });
  await p.evaluate(() => { const b = document.getElementById('markAddBtn'); if (b) b.click(); });
  await p.waitForTimeout(900);
  await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg'); if (!bg) return 'no prompt';
    const inp = bg.querySelector('input'); if (!inp) return 'no input';
    inp.value = 'later'; inp.dispatchEvent(new Event('input'));
    const ok = Array.from(bg.querySelectorAll('button')).find(b => /save|ok|done/i.test(b.textContent)); if (ok) ok.click();
  });
  await p.waitForTimeout(1200);
  const storeNext = await p.evaluate(() => localStorage.getItem('vp-marks.v1') || '');
  const rowNext = await p.evaluate(() => (document.getElementById('markList') || {}).textContent || '');
  assert.ok(storeNext.indexOf('intro') >= 0, 'the moment the delete was refused for is still stored after the next save: ' + JSON.stringify(storeNext));
  assert.ok(storeNext.indexOf('later') >= 0, 'and the next save stored the moment it was asked to: ' + JSON.stringify(storeNext));
  assert.equal(await rows(p), 2, 'the list shows both moments: ' + JSON.stringify(rowNext));
  assert.deepEqual(errors, []);
  console.log('PASS a refused add and a refused delete both leave the list on the device');
}).catch(e => { console.error(e); process.exitCode = 1; });
