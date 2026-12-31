// Round 10068: a refused photo note does not erase the one already saved.
//
// With the photos store refusing writes, picking a new photo for a video that already has one deleted the entry from memory
// and put the row back to "Add a photo note" - while the store still held the earlier photo. The card claimed a deletion
// that had not happened, and the earlier photo note looked gone until a reload.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid00000001', title: 'vid one' }], later: [], favs: [], hist: [], playlists: [] }));
  });
  await boot();
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const o = document.querySelector('#queueList .lib-open'); if (o) o.click(); });
  await p.waitForTimeout(1400);
  await p.evaluate(() => {
    window.__seen = [];
    const t = document.getElementById('vpToast');
    if (t) new MutationObserver(() => { const s = t.textContent.trim(); if (s) window.__seen.push(s.slice(0, 110)); }).observe(t, { childList: true, subtree: true, characterData: true });
    const row = document.getElementById('vphotoRow298');
    const inp = row ? row.querySelector('input[type=file]') : null;
    if (inp) inp.id = 'vpPhotoIn10068';
  });
  const pick = async () => { await p.setInputFiles('#vpPhotoIn10068', { name: 'px.png', mimeType: 'image/png', buffer: PNG }); await p.waitForTimeout(1200); };
  const rowText = () => p.evaluate(() => { const r = document.getElementById('vphotoRow298'); return r ? r.textContent.replace(/\s+/g, ' ').trim().slice(0, 120) : 'missing'; });

  await pick();
  assert.ok((await rowText()).indexOf('Replace the photo note') >= 0, 'the first photo is saved and the row offers to replace it: ' + JSON.stringify(await rowText()));
  const storedBefore = await p.evaluate(() => (localStorage.getItem('vp-vphotos.v1') || '').slice(0, 60));
  assert.ok(storedBefore.indexOf('data:image/jpeg') > 0, 'the photo is in the store: ' + JSON.stringify(storedBefore));

  await p.evaluate(() => {
    window.__realSet = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (String(k) === 'vp-vphotos.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } return window.__realSet.call(this, k, v); };
  });
  await pick();
  const after = await rowText();
  const seen = await p.evaluate(() => window.__seen.slice(-3));
  assert.ok(seen.some((s) => s.indexOf('Could not save the photo note') >= 0), 'the refusal is said: ' + JSON.stringify(seen));
  assert.ok(after.indexOf('Replace the photo note') >= 0, 'the photo already saved is still there after a refused one: ' + JSON.stringify(after));
  assert.ok(after.indexOf('Add a photo note') < 0, 'the card does not claim the photo note is gone: ' + JSON.stringify(after));

  assert.deepEqual(errors, []);
  console.log('PASS a refused photo note does not erase the one already saved');
}).catch(e => { console.error(e); process.exitCode = 1; });
