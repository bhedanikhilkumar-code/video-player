// Round 13808 (playlists lane, UI): a playlist is trimmed to its cap when the device's copy is read, and the load said
// nothing about the videos it left out - while the library's own load names its queue and Watch later cuts in the same
// line. This seeds a device whose playlist holds more videos than the cap and reads what the app says on the way in.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    const long = [];
    for (let i = 1; i <= 53; i++) long.push({ id: 'L' + String(i).padStart(10, '0'), title: 'Long ' + i });
    const short = [{ id: 'shortone001', title: 'Short One' }, { id: 'shorttwo001', title: 'Short Two' }, { id: 'shortthree1', title: 'Short Three' }];
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Long one', items: long }, { name: 'Short one', items: short }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(900);
  const after = await p.evaluate(() => {
    const err = document.getElementById('libError');
    const list = document.getElementById('plList');
    const stored = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]');
    return {
      line: err ? (err.textContent || '').trim() : '',
      card: list ? (list.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 900) : '',
      storedLong: (stored[0] && stored[0].items || []).length,
      storedShort: (stored[1] && stored[1].items || []).length
    };
  });
  console.log('READING after: ' + JSON.stringify(after));
  assert.match(after.card, /Long one/, 'the card lists the long playlist: ' + JSON.stringify(after.card));
  assert.match(after.card, /Long one50 videos/, 'and it reads at the cap, so the cut happened: ' + JSON.stringify(after.card));
  assert.match(after.card, /Short one/, 'the short playlist is there too: ' + JSON.stringify(after.card));
  assert.equal(after.storedLong, 53, 'the device still holds all 53 until a playlist save rewrites it: ' + JSON.stringify(after));
  assert.match(after.line, /"Long one": A playlist holds up to 50 videos - the other 3 were left out\./,
    'and the load says which playlist was cut and by how much: ' + JSON.stringify(after.line));
  assert.doesNotMatch(after.line, /Short one/,
    'the playlist that fits is not named as a loss: ' + JSON.stringify(after.line));
});
