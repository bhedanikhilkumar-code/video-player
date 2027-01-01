// With Watch later full, the history-file import showed a disabled "Add to Watch later (0)" and a summary that only
// said how many videos were found, never why none of them could go in.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const later = [];
    for (let i = 1; i <= 50; i++) later.push({ id: 'later' + String(i).padStart(6, '0'), title: 'parked ' + i, ts: 1700000000000 });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later, hist: [] }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    document.getElementById('hxBtn').click();
    await new Promise(r => setTimeout(r, 300));
    const entries = [];
    for (let i = 1; i <= 3; i++) entries.push({ title: 'Watched lesson ' + i, titleUrl: 'https://www.youtube.com/watch?v=hxfull' + String(i).padStart(5, '0'), time: new Date(Date.now() - i * 3600000).toISOString() });
    const file = new File([JSON.stringify(entries)], 'watch-history.json', { type: 'application/json' });
    const fi = document.getElementById('hxFile');
    Object.defineProperty(fi, 'files', { value: [file], configurable: true });
    fi.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise(r => setTimeout(r, 700));
    const sum = document.getElementById('hxSum'), addB = document.getElementById('hxAdd');
    return { sum: sum ? sum.textContent : 'no summary', label: addB ? addB.textContent : '', disabled: addB ? addB.disabled : null };
  });
  assert.match(out.sum, /full at 50/, 'the summary says Watch later is full: ' + JSON.stringify(out));
  assert.equal(out.disabled, true, 'the add button stays disabled: ' + JSON.stringify(out));
  assert.deepEqual(errors, []);
  console.log('PASS a full Watch later is named in the history-file import summary');
}).catch(e => { console.error(e); process.exitCode = 1; });
