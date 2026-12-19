// Round 12303: a refused rename leaves the card showing what the device holds, and does not claim a rename.
//
// Measured with vp-marks.v1 refusing every write: rename "intro" to "renamed" and the card said the refusal while the row read
// "renamed" over a store holding "intro", so the list claimed a rename the device never took. Round 7429 had already withheld
// the success line on this path; the name itself was never put back. The add path and the shift undo already roll back
// (rounds 7427 and 11329).
//
// Three behaviours are checked, because two of them are invisible in the row at the moment of the refusal:
//   1. the row shows the stored name straight away;
//   2. no note later claims "Moment renamed" (the refusal note holds the line, so a success note queues behind it);
//   3. another tab's save still reaches this card - a refused write left in memory is an "in-flight edit", and the card ignores
//      another tab while one is pending.
const assert = require('node:assert/strict');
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
  await p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('#markList button')).find(x => x.textContent.trim() === '✏');
    if (b) b.click();
  });
  await p.waitForTimeout(800);
  const answered = await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg'); if (!bg) return 'no prompt';
    const inp = bg.querySelector('input'); if (!inp) return 'no input';
    inp.value = 'renamed'; inp.dispatchEvent(new Event('input'));
    const ok = Array.from(bg.querySelectorAll('button')).find(b => /save|ok|done/i.test(b.textContent));
    if (!ok) return 'buttons: ' + Array.from(bg.querySelectorAll('button')).map(b => b.textContent).join('|');
    ok.click(); return 'answered';
  });
  await p.waitForTimeout(1200);
  const row = await p.evaluate(() => (document.getElementById('markList') || {}).textContent || '');
  const store = await p.evaluate(() => localStorage.getItem('vp-marks.v1') || '');
  assert.equal(answered, 'answered', 'the rename prompt was answered: ' + JSON.stringify(answered));
  assert.ok(store.indexOf('intro') >= 0, 'the store keeps the name it had, so the write really was refused: ' + JSON.stringify(store));
  assert.ok(row.indexOf('intro') >= 0, 'the row shows the name that is still stored: ' + JSON.stringify(row));

  const notes = [];
  const t0 = Date.now();
  while (Date.now() - t0 < 7000) {
    notes.push(await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || ''));
    await p.waitForTimeout(400);
  }
  assert.ok(!notes.some(n => /Moment renamed/.test(n)), 'no note claims the moment was renamed: ' + JSON.stringify(Array.from(new Set(notes))));
  assert.ok(notes.some(n => /Could not save/.test(n)), 'the card says the save was refused: ' + JSON.stringify(Array.from(new Set(notes))));

  await p.evaluate(() => {
    Storage.prototype.setItem = window.__realSet;
    const cur = JSON.parse(localStorage.getItem('vp-marks.v1'));
    cur.dQw4w9WgXcQ.push({ t: 30, name: 'other-tab' });
    localStorage.setItem('vp-marks.v1', JSON.stringify(cur));
    window.dispatchEvent(new StorageEvent('storage', { key: 'vp-marks.v1', newValue: JSON.stringify(cur) }));
  });
  await p.waitForTimeout(1200);
  const row2 = await p.evaluate(() => (document.getElementById('markList') || {}).textContent || '');
  assert.ok(row2.indexOf('other-tab') >= 0, "another tab's moment reaches this card after a refused rename: " + JSON.stringify(row2));
  assert.ok(row2.indexOf('intro') >= 0, 'and the first moment still reads its stored name: ' + JSON.stringify(row2));
  assert.deepEqual(errors, []);
  console.log('PASS a refused rename keeps the stored name');
}).catch(e => { console.error(e); process.exitCode = 1; });
