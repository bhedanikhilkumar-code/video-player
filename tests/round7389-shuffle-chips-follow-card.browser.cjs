// Shuffle play on the Favourites and Watch later cards read the raw stored lists, so with Hide shorts (or Only
// unwatched, or a length filter) on they queued videos the card was hiding.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, favHideShorts: true, laterHideShorts330: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], hist: [],
      favs: [
        { id: 'fsh00000001', title: 'Long favourite', dur: 1800 },
        { id: 'fsh00000002', title: 'Short favourite', dur: 30 }
      ],
      later: [
        { id: 'lsh00000001', title: 'Long parked', dur: 1800, ts: Date.now() },
        { id: 'lsh00000002', title: 'Short parked', dur: 30, ts: Date.now() - 1000 }
      ]
    }));
  });
  await boot();
  const favOut = await p.evaluate(async () => {
    const btn = document.getElementById('favShufBtn');
    if (!btn) return { why: 'no favourites shuffle chip' };
    btn.click();
    await new Promise(r => setTimeout(r, 400));
    return { queue: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || [] };
  });
  assert.ok(!favOut.why, favOut.why);
  assert.equal(favOut.queue.length, 1, 'favourites shuffle follows the filtered card: ' + JSON.stringify(favOut.queue));
  assert.equal(favOut.queue[0].id, 'fsh00000001', 'the hidden short favourite stayed out: ' + JSON.stringify(favOut.queue));
  const laterOut = await p.evaluate(async () => {
    const btn = document.getElementById('laterShufBtn');
    if (!btn) return { why: 'no Watch later shuffle chip' };
    btn.click();
    await new Promise(r => setTimeout(r, 400));
    return { queue: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || [] };
  });
  assert.ok(!laterOut.why, laterOut.why);
  assert.equal(laterOut.queue.length, 1, 'Watch later shuffle follows the filtered card: ' + JSON.stringify(laterOut.queue));
  assert.equal(laterOut.queue[0].id, 'lsh00000001', 'the hidden short parked row stayed out: ' + JSON.stringify(laterOut.queue));
  assert.deepEqual(errors, []);
  console.log('PASS both list shuffle chips follow the card, not the hidden rows');
}).catch(e => { console.error(e); process.exitCode = 1; });
