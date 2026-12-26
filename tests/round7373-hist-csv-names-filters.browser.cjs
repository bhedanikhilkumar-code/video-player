// The CSV export writes the whole stored history while the text export next to it writes the filtered view, and
// nothing said so: with a filter hiding every row the CSV still saved everything and claimed only "saved as CSV".
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const now = Date.now(), hist = [];
    for (let i = 0; i < 2; i++) hist.push({ id: 'csvh' + String(i).padStart(7, '0'), title: 'Watched ' + i, ts: now - i * 1000, done: true });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histUnwatched: true }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const msgs = [];
    document.getElementById('histCsvBtn').click();
    for (let i = 0; i < 10; i++) {
      await new Promise(r => setTimeout(r, 100));
      const t = document.getElementById('vpToast');
      if (t && t.textContent) msgs.push(t.textContent);
    }
    return { msgs };
  });
  assert.ok(out.msgs.some(t => /filters ignored/.test(t)), 'the CSV says it keeps the whole history: ' + JSON.stringify(out.msgs));
  assert.deepEqual(errors, []);
  console.log('PASS the history CSV says it holds the whole history, filters ignored');
}).catch(e => { console.error(e); process.exitCode = 1; });
