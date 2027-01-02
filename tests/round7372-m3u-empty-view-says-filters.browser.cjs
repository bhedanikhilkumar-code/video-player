// The .m3u exports pass the filtered view but always explained an empty file as "no favourites yet", so a list whose
// rows were all hidden by a filter was reported as an empty list.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const now = Date.now(), favs = [], hist = [];
    for (let i = 0; i < 2; i++) {
      const id = 'm3u' + String(i).padStart(8, '0');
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
    const msgs = [];
    document.getElementById('favM3uBtn330').click();
    for (let i = 0; i < 10; i++) {
      await new Promise(r => setTimeout(r, 100));
      const t = document.getElementById('vpToast'), e = document.getElementById('libError');
      if (t && t.textContent) msgs.push(t.textContent);
      if (e && e.textContent) msgs.push(e.textContent);
    }
    return { msgs };
  });
  assert.deepEqual(seen, [], 'nothing is downloaded when the filter hides every row');
  assert.ok(out.msgs.some(t => /filters hide every video/.test(t)), 'the reason names the filters, not an empty list: ' + JSON.stringify(out.msgs));
  assert.ok(!out.msgs.some(t => /No favourites yet/.test(t)), 'it does not claim the list is empty: ' + JSON.stringify(out.msgs));
  assert.deepEqual(errors, []);
  console.log('PASS an empty .m3u export names the filter instead of claiming the list is empty');
}).catch(e => { console.error(e); process.exitCode = 1; });
