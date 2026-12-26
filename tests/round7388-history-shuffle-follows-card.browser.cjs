// Shuffle play and Surprise me on Recently watched read the raw stored history, so with Hide shorts (or Only
// unwatched, or a length filter) on they queued/played videos the card was hiding.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histHideShorts: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], favs: [], later: [],
      hist: [
        { id: 'hsv00000001', title: 'Long watched', dur: 1800, ts: Date.now() },
        { id: 'hsv00000002', title: 'Short watched', dur: 30, ts: Date.now() - 1000 }
      ]
    }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const btn = document.getElementById('histShufBtn');
    if (!btn) return { why: 'no history shuffle chip' };
    btn.click();
    await new Promise(r => setTimeout(r, 500));
    return { queue: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || [] };
  });
  assert.ok(!out.why, out.why);
  assert.equal(out.queue.length, 1, 'the shuffle follows the filtered card: ' + JSON.stringify(out.queue));
  assert.equal(out.queue[0].id, 'hsv00000001', 'the hidden short stayed out: ' + JSON.stringify(out.queue));
  assert.deepEqual(errors, []);
  console.log('PASS Shuffle play on Recently watched follows the card, not the hidden rows');
}).catch(e => { console.error(e); process.exitCode = 1; });
