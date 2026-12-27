// The Favourites total summed the whole stored list while the card under it shows the filtered view, so with Hide
// shorts on the line counted clips the card was hiding (Watch later's own total already leaves out snoozed rows).
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const now = Date.now();
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], later: [],
      favs: [{ id: 'fshort00001', title: 'Short clip' }, { id: 'flong000001', title: 'Long one' }],
      hist: [
        { id: 'fshort00001', title: 'Short clip', ts: now - 3000, t: 5, dur: 30 },
        { id: 'flong000001', title: 'Long one', ts: now - 2000, t: 60, dur: 600 }
      ]
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, favHideShorts: true }));
  });
  await boot();
  const line = await p.evaluate(() => { const el = document.getElementById('favTime'); return el ? el.textContent : 'no line'; });
  assert.match(line, /~ 10 min/, 'the total counts only what the card shows: ' + JSON.stringify(line));
  assert.ok(!/11 min/.test(line), 'the hidden short is not counted: ' + JSON.stringify(line));
  assert.deepEqual(errors, []);
  console.log('PASS the favourites total follows the card instead of counting hidden shorts');
}).catch(e => { console.error(e); process.exitCode = 1; });
