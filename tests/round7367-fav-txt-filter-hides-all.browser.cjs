// "Favourites as a text file" guarded on the stored list but wrote the filtered view, so with Hide shorts on and
// only short favourites saved it downloaded an empty file and still said the favourites were saved.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const now = Date.now(), favs = [], hist = [];
    for (let i = 0; i < 2; i++) {
      const id = 'short' + String(i).padStart(6, '0');
      favs.push({ id, title: 'Clip ' + i });
      hist.push({ id, title: 'Clip ' + i, ts: now - i * 1000, dur: 30, t: 10 });
    }
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs, later: [], hist }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, favHideShorts: true }));
  });
  await boot();
  const seen = [];
  p.on('download', () => seen.push('download'));
  const out = await p.evaluate(async () => {
    const toasts = [];
    document.getElementById('favTxtBtn').click();
    for (let i = 0; i < 10; i++) {
      await new Promise(r => setTimeout(r, 100));
      const t = document.getElementById('vpToast');
      if (t && t.textContent) toasts.push(t.textContent);
    }
    return { toasts };
  });
  assert.deepEqual(seen, [], 'nothing is downloaded when the filter hides every row');
  assert.ok(out.toasts.some(t => /filters hide every video in Favourites/.test(t)), 'the empty export says why: ' + JSON.stringify(out.toasts));
  assert.deepEqual(errors, []);
  console.log('PASS a favourites text export with every row filtered out says so instead of saving an empty file');
}).catch(e => { console.error(e); process.exitCode = 1; });
