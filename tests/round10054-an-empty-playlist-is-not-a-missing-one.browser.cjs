// Round 10054: an empty playlist is not a missing one.
//
// "Save all playlists as a text file" and "Copy all playlists" skip playlists that hold no videos, and when that leaves
// nothing to write they say "No saved playlists yet." - which is false when the person has saved playlists that are simply
// empty. The app already has the true sentence for that state, "No playlist has any videos yet.", with its own translations.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = () => p.evaluate(() => {
    const lib = { favs: [], later: [], hist: [], queue: [], pls: [] };
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Mix', items: [] }]));
  });
  await seed();
  await boot();
  await p.waitForTimeout(1300);
  const out = await p.evaluate(async () => {
    const btn = document.getElementById('plAllTxtBtn');
    if (!btn) return { error: 'no save-all chip' };
    btn.click();
    await new Promise((r) => setTimeout(r, 400));
    return { msg: (document.getElementById('plMsg') || {}).textContent || '' };
  });
  assert.equal(out.msg, 'No playlist has any videos yet.', 'the card names the reason that is true: ' + JSON.stringify(out.msg));
  assert.deepEqual(errors, []);
  console.log('PASS an empty playlist is not a missing one');
}).catch(e => { console.error(e); process.exitCode = 1; });
