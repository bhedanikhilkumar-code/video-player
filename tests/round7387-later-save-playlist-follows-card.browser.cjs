// "Save as playlist" on Watch later saved the raw stored list, so with Hide shorts (or Only unwatched, or a length
// filter) on, the playlist held videos the card was hiding - Favourites was fixed for this, Watch later was not.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, laterHideShorts330: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], hist: [], favs: [],
      later: [
        { id: 'lpl00000001', title: 'Long lecture', dur: 1800, ts: Date.now() },
        { id: 'lpl00000002', title: 'Short clip', dur: 30, ts: Date.now() - 1000 }
      ]
    }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const btn = document.getElementById('laterPlBtn');
    if (!btn) return { why: 'no Watch later save-as-playlist chip' };
    btn.click();
    await new Promise(r => setTimeout(r, 500));
    const pls = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]');
    return { names: pls.map(x => x.name), items: pls.length ? pls[0].items : [] };
  });
  assert.ok(!out.why, out.why);
  assert.equal(out.items.length, 1, 'the playlist follows the filtered card: ' + JSON.stringify(out.items));
  assert.equal(out.items[0].id, 'lpl00000001', 'the hidden short stayed out: ' + JSON.stringify(out.items));
  assert.deepEqual(errors, []);
  console.log('PASS Save as playlist on Watch later saves the card, not the hidden rows');
}).catch(e => { console.error(e); process.exitCode = 1; });
