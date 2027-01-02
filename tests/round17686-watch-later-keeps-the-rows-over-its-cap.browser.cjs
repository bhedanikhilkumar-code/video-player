// Round 17686 (w31): Watch later is capped at 50, and a store that already holds more is cut to 50 at load. The next
// save then writes that 50 back over the store, so 450 saved videos disappeared without a word while "Clear watched"
// named 17. Measured on tip 3369c1e9: store later 500 -> 50 (57,126 B -> 14,442 B), watched rows in the store 167 -> 6,
// window.__vpOverLoad9429 = {queue:0, later:450} and no sentence anywhere naming the 450.
// This guard seeds the store before the app boots, then pins three things: the library's own line names the overflow,
// the store still holds every row that was not watched, and the count the app says out loud is the count it removed.
// GUARD-BUDGET: 90 s - measured alone on this box 2 Jan 2027, guard green after the fix (red before it).
const assert = require('assert');
require('./round538-harness.cjs')(async ({ p }) => {
  const SEED = 500;
  await p.addInitScript((n) => {
    try {
      if (localStorage.getItem('vp-library.v1')) return;
      const now = Math.floor(Date.now() / 1000), later = [], hist = [];
      for (let i = 0; i < n; i++) {
        const id = 'probe' + String(i).padStart(6, '0');            // 11 chars, the shape of a YouTube id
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
  /* rule 39: a notice is polled, never read once */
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
  await p.waitForTimeout(1200);
  const seeded = await store();
  assert.equal(seeded.later, SEED, 'the store starts with the seeded rows: ' + JSON.stringify(seeded));
  assert.ok(seeded.watched > 100, 'the seed carries watched rows: ' + JSON.stringify(seeded));
  // the library card, open
  await p.evaluate(() => {
    const h = document.getElementById('helpHeading'); if (h) { const d = h.closest('details'); if (d && !d.open) d.open = true; h.click(); }
    const lh = document.getElementById('libHeading'); if (lh) { const d2 = lh.closest('details'); if (d2 && !d2.open) d2.open = true; lh.click(); }
  });
  await p.waitForTimeout(700);
  const over = await p.evaluate(() => window.__vpOverLoad9429 || null);
  assert.ok(over && over.later === SEED - 50, 'the app counts the rows over its 50 cap: ' + JSON.stringify(over));
  // 1) the library's own line names the overflow, in the first seconds after boot
  const lines = await pollText(['libListMsg', 'laterTime', 'laterOldLine', 'vpToast'], String(over.later));
  const named = lines.some((s) => s.includes(String(over.later)));
  assert.ok(named, 'the library names the ' + over.later + ' saved videos that are over the 50 cap: ' + JSON.stringify(lines));
  // 2) the store still holds them: a render or a repaint may not write the trimmed list back
  const afterBoot = await store();
  assert.equal(afterBoot.later, SEED, 'the store still holds every saved row after boot: ' + JSON.stringify(afterBoot));
  // 3) Clear watched removes the watched rows and says their number - not a number about a trimmed copy
  const beforeClear = await store();
  await p.evaluate(() => { const b = document.getElementById('laterClrWBtn'); if (b) b.click(); });
  const clearLines = await pollText(['vpToast', 'libListMsg'], null);
  const said = clearLines.find((s) => /\d+ watched videos? removed/.test(s)) || '';
  assert.ok(said, 'Clear watched says how many it removed: ' + JSON.stringify(clearLines));
  const saidCount = Number((said.match(/(\d+) watched/) || [])[1]);
  assert.ok(saidCount > 0, 'Clear watched removed something: ' + said);
  /* the app judges "watched" from the history rows it drew, and history is capped at 20 in memory, so the guard does
     not model that rule - it pins the promise instead: the number said out loud is the number of rows that left the
     store, and every other saved row is still there. */
  const afterClear = await store();
  assert.equal(afterClear.later, beforeClear.later - saidCount, 'the number Clear watched says is the number of rows it removed (' + said + '): ' + JSON.stringify({ beforeClear, afterClear }));
  /* every row that left was a watched row: the store's own watched count falls by exactly the number said out loud.
     (The app judges watched from the history rows it drew and history is capped at 20 in memory, so it removes the 20
     it can see; the guard pins that nothing else goes with them.) */
  assert.equal(beforeClear.watched - afterClear.watched, saidCount, 'only watched rows left the store (' + said + '): ' + JSON.stringify({ beforeClear, afterClear }));
});

