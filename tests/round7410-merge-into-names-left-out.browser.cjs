// Merging a playlist into one that is nearly full stopped at 50 videos and still said "Videos merged: 5",
// with no word that the rest of the source list never landed.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const src = [], tgt = [];
    for (let i = 1; i <= 12; i++) src.push({ id: 'mgs' + String(i).padStart(8, '0'), title: 'Source ' + i });
    for (let i = 1; i <= 45; i++) tgt.push({ id: 'mgt' + String(i).padStart(8, '0'), title: 'Target ' + i });
    localStorage.setItem('vp-library.v1', JSON.stringify({ qcur: null, queue: [], hist: [], favs: [], later: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Src7410', items: src }, { name: 'Tgt7410', items: tgt }]));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const btn = [...document.querySelectorAll('button')].find(b => (b.getAttribute('aria-label') || '') === 'Merge into: Src7410');
    if (!btn) return { why: 'no Merge into chip for the playlist' };
    window.vpAsk = function () { return Promise.resolve('Tgt7410'); };
    btn.click();
    await new Promise(r => setTimeout(r, 600));
    const pls = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]');
    const t = pls.find(x => x.name === 'Tgt7410') || { items: [] };
    return { toast: (document.getElementById('vpToast') || {}).textContent || '', tgt: t.items.length };
  });
  assert.ok(!out.why, out.why);
  assert.equal(out.tgt, 50, 'the target filled up to its cap: ' + out.tgt);
  assert.match(out.toast, /Videos merged: 5/, 'the note still says what landed: ' + out.toast);
  assert.match(out.toast, /7 left out - a playlist holds 50 videos\./, 'and names the videos the cap kept out: ' + out.toast);
  assert.deepEqual(errors, []);
  console.log('PASS Merge into names the videos the 50-video cap kept out');
}).catch(e => { console.error(e); process.exitCode = 1; });
