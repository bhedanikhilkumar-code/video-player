// Round 11294: a photo this browser cannot open says what to do next, not only that it failed.
//
// The photo-note import answered a file it could not decode with "Could not read that image." - true, and a dead end:
// nothing said the format was the problem or what to pick instead. A phone photo in a format the browser cannot open
// (HEIC on most desktop browsers and on Chrome for Android's file picker) reaches exactly this branch, and so does a
// damaged file. The row now says the format is what it could not open and to pick a JPEG or PNG.
const assert = require('node:assert/strict');
// Bytes that carry an image type and nothing decodable: the file picker accepts the file as image/png and the browser
// cannot open it, which is the state a photo in a format the browser does not support reaches.
const BROKEN = Buffer.from('not an image this browser can open', 'utf8');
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
    if (t) new MutationObserver(() => { const s = t.textContent.trim(); if (s) window.__seen.push(s.slice(0, 160)); }).observe(t, { childList: true, subtree: true, characterData: true });
    const row = document.getElementById('vphotoRow298');
    const inp = row ? row.querySelector('input[type=file]') : null;
    if (inp) inp.id = 'vpPhotoIn11294';
  });
  await p.setInputFiles('#vpPhotoIn11294', { name: 'photo.png', mimeType: 'image/png', buffer: BROKEN });
  await p.waitForTimeout(1500);
  const seen = await p.evaluate(() => window.__seen.slice(-4));
  const said = seen.join(' | ');
  assert.ok(seen.some((s) => s.indexOf('Could not read that image') >= 0), 'the failure is said at all: ' + JSON.stringify(seen));
  assert.ok(said.indexOf('Pick a JPEG or PNG photo') >= 0, 'the row says which format to pick instead of only that it failed: ' + JSON.stringify(seen));
  assert.deepEqual(errors, []);
  console.log('Round 11294: a photo the browser cannot open says to pick a JPEG or PNG');
}).catch(e => { console.error(e); process.exitCode = 1; });
