// Round 17704 (w31): "Clear watched" decides from the history rows the app has drawn, and the history list is capped at
// 20 rows in memory while the store keeps every row it was given. Measured on tip dc3b09b9 with 500 saved Watch later
// rows of which 167 were watched: the chip said "20 watched videos removed", the store went 500 -> 480, and 147 watched
// rows stayed in Watch later. The same test backs the favourites and queue chips, so all of them stopped at the drawn 20.
// GUARD-BUDGET: 90 s - measured alone on this box 2 Jan 2027, guard green after the fix.
const assert = require('assert');
require('./round538-harness.cjs')(async ({ p }) => {
  const SEED = 500;
  await p.addInitScript((n) => {
    try {
      if (localStorage.getItem('vp-library.v1')) return;
      const now = Math.floor(Date.now() / 1000), later = [], hist = [];
      for (let i = 0; i < n; i++) {
        const id = 'probe' + String(i).padStart(6, '0');
        later.push({ id, title: 'Probe video ' + i, ts: (now - i * 60) * 1000 });
        if (i % 3 === 0) hist.push({ id, title: 'Probe video ' + i, t: now - i * 60, dur: 100, done: true });
      }
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later, hist, pls: [] }));
    } catch (e) {}
  }, SEED);
  const store = () => p.evaluate(() => {
    let d = null; try { d = JSON.parse(localStorage.getItem('vp-library.v1') || 'null'); } catch (e) {}
    if (!d) return { later: null, watched: null, hist: null };
    const byId = {}; (Array.isArray(d.hist) ? d.hist : []).forEach((h) => { if (h && h.id) byId[h.id] = h; });
    const l = Array.isArray(d.later) ? d.later : [];
    let watched = 0;
    l.forEach((it) => { const h = byId[it.id]; if (h && (h.done === true || (Number(h.dur) > 0 && Number(h.t) >= Number(h.dur) - 5))) watched++; });
    return { later: l.length, watched, hist: Array.isArray(d.hist) ? d.hist.length : null };
  });
  const pollText = (ids, needle) => p.evaluate(async ({ ids, needle }) => {
    const seen = [];
    for (let i = 0; i < 15; i++) {
      for (const id of ids) { const e = document.getElementById(id); const v = e ? (e.textContent || '').trim() : ''; if (v && !seen.includes(id + ': ' + v)) seen.push(id + ': ' + v); }
      if (needle && seen.some((s) => s.includes(needle))) break;
      await new Promise((r) => setTimeout(r, 200));
    }
    return seen;
  }, { ids, needle });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.reload();
  await p.waitForTimeout(1400);
  const before = await store();
  assert.equal(before.later, SEED, 'the store starts with the seeded rows: ' + JSON.stringify(before));
  assert.ok(before.watched > 100, 'the seed carries watched rows: ' + JSON.stringify(before));
  await p.evaluate(() => {
    const h = document.getElementById('helpHeading'); if (h) { const d = h.closest('details'); if (d && !d.open) d.open = true; h.click(); }
    const lh = document.getElementById('libHeading'); if (lh) { const d2 = lh.closest('details'); if (d2 && !d2.open) d2.open = true; lh.click(); }
  });
  await p.waitForTimeout(700);
  await p.evaluate(() => { const b = document.getElementById('laterClrWBtn'); if (b) b.click(); });
  const lines = await pollText(['vpToast', 'libListMsg'], 'watched videos removed');
  const said = lines.find((s) => /\d+ watched videos? removed/.test(s)) || '';
  assert.ok(said, 'Clear watched says how many it removed: ' + JSON.stringify(lines));
  const saidCount = Number((said.match(/(\d+) watched/) || [])[1]);
  const after = await store();
  /* the promise of the chip is every saved video whose history says watched, not the twenty the list happens to draw */
  assert.equal(saidCount, before.watched, 'the number Clear watched says is the number of watched rows the store holds (' + said + ')');
  assert.equal(after.watched, 0, 'no watched row is left in Watch later: ' + JSON.stringify({ before, after }));
  assert.equal(after.later, before.later - saidCount, 'exactly the watched rows left the store: ' + JSON.stringify({ before, after }));
});

