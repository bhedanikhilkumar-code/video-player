// Round 12440: a photo note and a voice note the browser refused to delete both said they were deleted.
//
// Measured with vp-vphotos.v1 and vp-vnotes.v1 refusing every write: the card said "Photo note deleted." / "Voice note
// deleted.", the button flipped back to "Add a photo note" / "Record", and the store still held the note - so a note that is
// still on the device looked gone, and the next load brought it back under a sentence that said it had been deleted. The
// photo note's save path reads its write (10068) and the typed note's delete does too (9815); these two deletes did not.
const assert = require('node:assert/strict');
const photo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate((photo) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'dQw4w9WgXcQ', title: 'fixture video' }], later: [], favs: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-vphotos.v1', JSON.stringify({ dQw4w9WgXcQ: { d: photo, t: 1 } }));
    localStorage.setItem('vp-vnotes.v1', JSON.stringify({ dQw4w9WgXcQ: { d: 'data:audio/webm;base64,AAAA', t: 1, sec: 3 } }));
  }, photo);
  await boot();
  await p.waitForTimeout(1000);
  await require('./fake-saved-video.cjs')({ p, duration: 100 });
  await p.waitForTimeout(800);
  await p.evaluate(() => {
    const card = document.getElementById('ctl-notes'); if (card) card.open = true;
    window.__realSet = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-vphotos.v1' || k === 'vp-vnotes.v1') throw new Error('QuotaExceededError'); return window.__realSet.call(this, k, v); };
  });
  await p.waitForTimeout(400);

  const photoBefore = await p.evaluate(() => ({ del: !!document.getElementById('vphotoDel298'), view: !!(document.getElementById('vphotoView298') && !document.getElementById('vphotoView298').hidden) }));
  assert.ok(photoBefore.view, 'the card offers the photo note it holds: ' + JSON.stringify(photoBefore));
  await p.evaluate(() => { const b = document.getElementById('vphotoDel298'); if (b) b.click(); });
  await p.waitForTimeout(1200);
  const storeP = await p.evaluate(() => localStorage.getItem('vp-vphotos.v1') || '');
  const cardP = await p.evaluate(() => ({ view: !!(document.getElementById('vphotoView298') && !document.getElementById('vphotoView298').hidden), add: (document.getElementById('vphotoAdd298') || {}).textContent || '' }));
  const notesP = [];
  { const t0 = Date.now(); while (Date.now() - t0 < 3000) { notesP.push(await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '')); await p.waitForTimeout(300); } }
  assert.ok(storeP.indexOf('data:image') >= 0, 'the store still holds the photo, so the delete really was refused: ' + JSON.stringify(storeP));
  assert.ok(cardP.view, 'the card still offers the photo the device holds: ' + JSON.stringify(cardP));
  assert.ok(!notesP.some(n => /Photo note deleted/.test(n)), 'no note claims the photo note was deleted: ' + JSON.stringify(Array.from(new Set(notesP))));

  const voiceBefore = await p.evaluate(() => !!(document.getElementById('vnotePlay294') && !document.getElementById('vnotePlay294').hidden));
  assert.ok(voiceBefore, 'the card offers the voice note it holds');
  await p.evaluate(() => { const b = document.getElementById('vnoteDel294'); if (b) b.click(); });
  await p.waitForTimeout(1200);
  const storeV = await p.evaluate(() => localStorage.getItem('vp-vnotes.v1') || '');
  const cardV = await p.evaluate(() => !!(document.getElementById('vnotePlay294') && !document.getElementById('vnotePlay294').hidden));
  const notesV = [];
  { const t0 = Date.now(); while (Date.now() - t0 < 3000) { notesV.push(await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '')); await p.waitForTimeout(300); } }
  assert.ok(storeV.indexOf('data:audio') >= 0, 'the store still holds the voice note, so the delete really was refused: ' + JSON.stringify(storeV));
  assert.ok(cardV, 'the card still offers the voice note the device holds');
  assert.ok(!notesV.some(n => /Voice note deleted/.test(n)), 'no note claims the voice note was deleted: ' + JSON.stringify(Array.from(new Set(notesV))));
  assert.deepEqual(errors, []);
  console.log('PASS a refused photo-note or voice-note delete keeps the note');
}).catch(e => { console.error(e); process.exitCode = 1; });
