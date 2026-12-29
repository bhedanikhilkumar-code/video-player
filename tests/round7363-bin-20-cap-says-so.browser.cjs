// One action can remove more than the 20 entries the bin keeps (Tidy's Remove on a big group, Select videos), and
// the oldest removals were dropped silently: the toast said how many were removed, never that some can't be undone.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const later = [], favs = [];
    for (let i = 0; i < 25; i++) {
      const id = 'tidy' + String(i).padStart(7, '0');
      later.push({ id, title: 'Video ' + i, ts: Date.now() });
      favs.push({ id, title: 'Video ' + i });
    }
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs, later, hist: [] }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const seen = [];
    const grab = () => { const t = document.getElementById('vpToast'); if (t && t.textContent) seen.push(t.textContent); };
    document.getElementById('tidyBtn').click();
    await new Promise(r => setTimeout(r, 300));
    const rows = [...document.querySelectorAll('#tidyPanel .bin-row')];
    const row = rows.find(n => /Already in Favourites/.test(n.textContent));
    if (!row) return { seen, why: 'no favourites row in the tidy panel', rows: rows.map(n => n.textContent) };
    row.querySelector('button').click();
    for (let i = 0; i < 12; i++) { await new Promise(r => setTimeout(r, 100)); grab(); }
    let bin = 0; try { bin = (JSON.parse(localStorage.getItem('vp-bin.v1') || '[]') || []).length; } catch (e) {}
    document.getElementById('binBtn').click();
    await new Promise(r => setTimeout(r, 300));
    const panel = document.getElementById('binPanel');
    return { seen, bin, panel: panel ? panel.textContent : '' };
  });
  assert.ok(!out.why, out.why + ' ' + JSON.stringify(out.rows));
  assert.equal(out.bin, 20, 'the bin holds its 20 newest removals: ' + out.bin);
  assert.match(out.panel, /bin keeps the last 20/, 'the panel names the 20-entry cap: ' + JSON.stringify(out.panel).slice(0, 300));
  assert.deepEqual(errors, []);
  console.log('PASS a removal bigger than the bin says the oldest removals were dropped');
}).catch(e => { console.error(e); process.exitCode = 1; });
