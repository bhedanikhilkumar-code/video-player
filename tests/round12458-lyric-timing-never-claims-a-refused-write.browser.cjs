// Round 12458: auto lyrics claimed "exact timing included" over a timing store that refused the write.
//
// Measured with vp-lyr-sync.v1 refusing every write and vp-lyrics.v1 writing fine: the card said "Lyrics found - exact timing
// included. (LRCLIB: Fixture Song - Band)" while the sync store held nothing, so the timing was announced and never kept. The
// Sync lines flow reads its write (9818) and 12450 gave the lyrics text this question; the timing beside it did not.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'dQw4w9WgXcQ', title: 'fixture video' }], later: [], favs: [], hist: [], playlists: [] }));
  });
  await boot();
  await p.waitForTimeout(1000);
  await require('./fake-saved-video.cjs')({ p, duration: 100 });
  await p.waitForTimeout(800);
  await p.evaluate(() => {
    window.fetch = function () { return Promise.resolve({ ok: true, json: function () { return Promise.resolve([{ trackName: 'Fixture Song', artistName: 'Band', duration: 100, syncedLyrics: '[00:01.00]first line\n[00:05.00]second line' }]); } }); };
    window.__realSet = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-lyr-sync.v1') throw new Error('QuotaExceededError'); return window.__realSet.call(this, k, v); };
  });

  // Auto lyrics: the words are saved, the timing is refused, and the card must not claim the timing.
  const clicked = await p.evaluate(() => { const b = Array.from(document.querySelectorAll('button')).find(x => /Auto lyrics/.test(x.textContent)); if (!b) return 'no button'; b.click(); return 'clicked'; });
  assert.equal(clicked, 'clicked', 'the auto lyrics button was there and pressed: ' + JSON.stringify(clicked));
  await p.waitForTimeout(2500);
  const lyr = await p.evaluate(() => localStorage.getItem('vp-lyrics.v1') || '');
  const syn = await p.evaluate(() => localStorage.getItem('vp-lyr-sync.v1') || '');
  const status = await p.evaluate(() => (document.getElementById('lyricsStatus') || {}).textContent || '');
  assert.ok(lyr.indexOf('first line') >= 0, 'the words were saved, so only the timing was refused: ' + JSON.stringify(lyr));
  assert.equal(syn, '', 'the timing store holds nothing, so its write really was refused: ' + JSON.stringify(syn));
  assert.ok(!/exact timing included/.test(status), 'the card does not say the exact timing came with it: ' + JSON.stringify(status));
  assert.ok(/tap Sync lines for exact timing/.test(status), 'and it points at Sync lines for the timing: ' + JSON.stringify(status));

  assert.deepEqual(errors, []);
  console.log('PASS auto lyrics never claims a timing the device refused');
}).catch(e => { console.error(e); process.exitCode = 1; });
