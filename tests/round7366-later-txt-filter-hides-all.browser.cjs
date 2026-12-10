// "Save as text file" on Watch later guarded on the stored list but wrote the filtered view, so with a filter
// hiding every row it downloaded an empty file and still said Watch later was saved.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const now = Date.now(), later = [], hist = [];
    for (let i = 0; i < 2; i++) {
      const id = 'later' + String(i).padStart(6, '0');
      later.push({ id, title: 'Parked ' + i, ts: now - i * 1000 });
      hist.push({ id, title: 'Parked ' + i, ts: now - i * 1000, done: true });
    }
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later, hist }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, laterUnwatched: true }));
  });
  await boot();
  const seen = [];
  p.on('download', () => seen.push('download'));
  const out = await p.evaluate(async () => {
    const toasts = [];
    document.getElementById('laterTxtBtn').click();
    for (let i = 0; i < 10; i++) {
      await new Promise(r => setTimeout(r, 100));
      const t = document.getElementById('vpToast');
      if (t && t.textContent) toasts.push(t.textContent);
    }
    return { toasts };
  });
  assert.deepEqual(seen, [], 'nothing is downloaded when the filter hides every row');
  assert.ok(out.toasts.some(t => /filters hide every video in Watch later/.test(t)), 'the empty export says why: ' + JSON.stringify(out.toasts));
  assert.deepEqual(errors, []);
  console.log('PASS a Watch later text export with every row filtered out says so instead of saving an empty file');
}).catch(e => { console.error(e); process.exitCode = 1; });
