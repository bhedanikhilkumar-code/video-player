// Round 12450: auto lyrics said "Lyrics found - exact timing included." over a write the device refused.
//
// Measured with vp-lyrics.v1 refusing every write and a canned LRCLIB answer: the card's line read "Lyrics found - exact timing
// included. (LRCLIB: Fixture Song - Band)", the lyrics box stayed empty and the store stayed null, so the person was told the
// words were in hand when nothing had been kept. The typed lyrics box has asked the store since 9332 and says "Not saved - export
// a backup before closing." when it refused; the auto path never asked.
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
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-lyrics.v1') throw new Error('QuotaExceededError'); return window.__realSet.call(this, k, v); };
  });
  const clicked = await p.evaluate(() => { const b = Array.from(document.querySelectorAll('button')).find(x => /Auto lyrics/.test(x.textContent)); if (!b) return 'no button'; b.click(); return 'clicked'; });
  assert.equal(clicked, 'clicked', 'the auto lyrics button was there and pressed: ' + JSON.stringify(clicked));
  await p.waitForTimeout(2500);
  const store = await p.evaluate(() => localStorage.getItem('vp-lyrics.v1') || '');
  const status = await p.evaluate(() => (document.getElementById('lyricsStatus') || {}).textContent || '');
  const box = await p.evaluate(() => (document.getElementById('lyricsBox') || {}).value || '');
  const notes = [];
  { const t0 = Date.now(); while (Date.now() - t0 < 10000) { notes.push(await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '')); await p.waitForTimeout(300); } }
  assert.equal(store, '', 'the store holds no lyrics, so the write really was refused: ' + JSON.stringify(store));
  assert.ok(!/Lyrics found/.test(status), 'the card does not say the lyrics were found and applied: ' + JSON.stringify(status));
  assert.ok(/Not saved/.test(status), 'the card says they were not saved: ' + JSON.stringify(status));
  assert.equal(box, '', 'and the box does not show lyrics the device does not hold: ' + JSON.stringify(box));
  assert.ok(!notes.some(n => /Auto lyrics/.test(n)), 'no note claims the auto lyrics were applied: ' + JSON.stringify(Array.from(new Set(notes))));
  assert.deepEqual(errors, []);
  console.log('PASS auto lyrics says it could not save when the device refuses');
}).catch(e => { console.error(e); process.exitCode = 1; });
