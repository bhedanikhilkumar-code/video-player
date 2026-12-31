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
    /* Round 17221 (lane w27) repair: this read the card's line once, 400 ms after the press, so a loaded box that wrote it
       later made the guard red on an app that was right. It now waits for that line, up to 3 s, and the assertion below is
       unchanged. */
    const until = Date.now() + 3000;
    let msg = '';
    do {
      await new Promise((r) => setTimeout(r, 200));
      msg = (document.getElementById('plMsg') || {}).textContent || '';
      if (/No playlist has any videos yet/.test(msg)) break;
    } while (Date.now() < until);
    return { msg };
  });
  assert.equal(out.msg, 'No playlist has any videos yet.', 'the card names the reason that is true: ' + JSON.stringify(out.msg));
  assert.deepEqual(errors, []);
  console.log('PASS an empty playlist is not a missing one');
}).catch(e => { console.error(e); process.exitCode = 1; });
