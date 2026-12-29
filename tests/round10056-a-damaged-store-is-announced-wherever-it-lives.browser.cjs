// GUARD-BUDGET: 420 s
// Round 16093 (w4): the damaged-store notice is read from #vpToast, the element the app says it in, not from
// document.body.innerText. A whole-page read carries every inline script with it, so a notice that only lives in code
// could satisfy it; the toast is what a person actually sees, and a store that stops announcing still fails here.
// Round 10056: a damaged store is announced wherever it lives.
//
// The empty-states seam had one open question: the corrupt-store notice names six keys, and whether every damage path in the
// stores that hold a person's data raises it was a per-store read nobody had done. Measured: ten stores, each seeded with
// bytes that cannot be parsed, each booted, and each says which store it could not read and whether a copy was kept. This
// pins that promise so a store that loses its notice goes red here rather than in front of a person who is told their data
// never existed.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const stores = ['vp-marks.v1', 'vp-library.v1', 'vp-notes.v1', 'vp-tags.v1', 'vp-rate.v1', 'vp-playlists.v1', 'vp-dl-hist', 'vp-chans.v1', 'vp-activity.v1', 'vp-vmem.v1', 'vp-lp-pos.v1'];
  const missing = [];
  for (const key of stores) {
    await p.evaluate((k) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem(k, k === 'vp-marks.v1' || k === 'vp-notes.v1' || k === 'vp-rate.v1' || k === 'vp-lp-pos.v1' ? '{"x":' : '[{"a":');
    }, key);
    await boot();
    await p.waitForTimeout(1300);
    const said = await p.evaluate(() => (((document.getElementById('vpToast') || {}).textContent) || '').replace(/\s+/g, ' '));
    if (!/Could not read your saved [A-Za-z ]+\. Starting fresh\. (A copy was kept\.|No copy could be kept\.)/.test(said)) missing.push(key);
  }
  assert.deepEqual(missing, [], 'every store that cannot be read says so: ' + JSON.stringify(missing));
  assert.deepEqual(errors, []);
  console.log('PASS a damaged store is announced wherever it lives');
}).catch(e => { console.error(e); process.exitCode = 1; });
