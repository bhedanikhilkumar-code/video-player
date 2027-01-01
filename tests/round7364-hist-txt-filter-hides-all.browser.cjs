// "History as a text file" checked the stored history, not the filtered view, so with a filter hiding every row it
// downloaded an empty file and still said the history was saved.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const now = Date.now(), hist = [];
    for (let i = 0; i < 3; i++) hist.push({ id: 'hist' + String(i).padStart(7, '0'), title: 'Watched ' + i, ts: now - i * 1000, done: true });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histUnwatched: true }));
  });
  await boot();
  const seen = [];
  p.on('download', () => seen.push('download'));
  const out = await p.evaluate(async () => {
    const toasts = [];
    document.getElementById('histTxtBtn').click();
    for (let i = 0; i < 10; i++) {
      await new Promise(r => setTimeout(r, 100));
      const t = document.getElementById('vpToast');
      if (t && t.textContent) toasts.push(t.textContent);
    }
    return { toasts };
  });
  assert.deepEqual(seen, [], 'nothing is downloaded when the filter hides every row');
  assert.ok(out.toasts.some(t => /filters hide every video/.test(t)), 'the empty export says why: ' + JSON.stringify(out.toasts));
  assert.deepEqual(errors, []);
  console.log('PASS a history text export with every row filtered out says so instead of saving an empty file');
}).catch(e => { console.error(e); process.exitCode = 1; });
