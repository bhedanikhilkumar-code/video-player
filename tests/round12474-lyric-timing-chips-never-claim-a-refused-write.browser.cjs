// Round 12474: the half-second lyric chips said "Lines moved half a second earlier." over a timing store that refused the write.
//
// Measured with vp-lyr-sync.v1 refusing every write: the chip raised "Lines moved half a second earlier." at once, the app-wide
// refusal note took the line a second later, and the false note came back at 7.3 s - so the person was told the lines moved, then
// told the save failed, then told again that they moved, while the store kept the times it had. 12458 gave auto lyrics' timing
// this question; the chips beside it never asked.
//
// The guard reads the note line for twelve seconds because of that queue: a two-second look sees the note and a four-second look
// misses the second showing entirely.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'dQw4w9WgXcQ', title: 'fixture video' }], later: [], favs: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-lyrics.v1', JSON.stringify({ dQw4w9WgXcQ: 'line one\nline two' }));
    localStorage.setItem('vp-lyr-sync.v1', JSON.stringify({ dQw4w9WgXcQ: [1, 5] }));
  });
  await boot();
  await p.waitForTimeout(1000);
  await require('./fake-saved-video.cjs')({ p, duration: 100 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => {
    window.__realSet = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-lyr-sync.v1') throw new Error('QuotaExceededError'); return window.__realSet.call(this, k, v); };
  });

  // The half-second chip: the timing store refuses, so nothing may claim the lines moved.
  const chip = await p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('button')).find(x => /0\.5s/.test(x.textContent) && /\u23EA/.test(x.textContent));
    if (!b) return { found: false };
    const dis = b.disabled; b.click();
    return { found: true, disabled: dis };
  });
  assert.ok(chip.found && !chip.disabled, 'the lines-earlier chip was there and enabled: ' + JSON.stringify(chip));
  await p.waitForTimeout(1200);
  const syn = await p.evaluate(() => localStorage.getItem('vp-lyr-sync.v1') || '');
  const notes = [];
  { const t0 = Date.now(); while (Date.now() - t0 < 12000) { notes.push(await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '')); await p.waitForTimeout(250); } }
  const seen = Array.from(new Set(notes));
  assert.ok(syn.indexOf('1,5') >= 0 || syn.indexOf('1, 5') >= 0, 'the store keeps the times it had, so the write really was refused: ' + JSON.stringify(syn));
  assert.ok(!seen.some(n => /Lines moved half a second/.test(n)), 'no note claims the lines moved: ' + JSON.stringify(seen));
  assert.ok(seen.some(n => /Could not save/.test(n)), 'the card says the move was not saved: ' + JSON.stringify(seen));

  // Regression guard for 12458: with the timing refused, auto lyrics must not promise the exact timing either.
  await p.evaluate(() => {
    localStorage.setItem('vp-lyrics.v1', '{}');
    window.dispatchEvent(new StorageEvent('storage', { key: 'vp-lyrics.v1', newValue: '{}' }));
    window.fetch = function () { return Promise.resolve({ ok: true, json: function () { return Promise.resolve([{ trackName: 'Fixture Song', artistName: 'Band', duration: 100, syncedLyrics: '[00:02.00]first line\n[00:06.00]second line' }]); } }); };
  });
  await p.waitForTimeout(600);
  await p.evaluate(() => { const b = Array.from(document.querySelectorAll('button')).find(x => /Auto lyrics/.test(x.textContent)); if (b) b.click(); });
  await p.waitForTimeout(2500);
  const lyr = await p.evaluate(() => localStorage.getItem('vp-lyrics.v1') || '');
  const syn2 = await p.evaluate(() => localStorage.getItem('vp-lyr-sync.v1') || '');
  const status = await p.evaluate(() => (document.getElementById('lyricsStatus') || {}).textContent || '');
  assert.ok(lyr.indexOf('first line') >= 0, 'the words were saved, so only the timing was refused: ' + JSON.stringify(lyr));
  assert.ok(syn2.indexOf('1,5') >= 0 || syn2.indexOf('1, 5') >= 0, 'and the timing store still holds the times it had, not the fetched ones: ' + JSON.stringify(syn2));
  assert.ok(!/exact timing included/.test(status), 'auto lyrics does not promise the exact timing: ' + JSON.stringify(status));
  assert.deepEqual(errors, []);
  console.log('PASS the lyric timing chips never claim a refused write');
}).catch(e => { console.error(e); process.exitCode = 1; });
