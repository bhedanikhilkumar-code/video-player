// GUARD-BUDGET: 70 s - two boots, one measurement each at 320 and 390 px
/* Round 15520 (lane w17): a tap target is at least 44x44. */
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const measure = () => p.evaluate(() => {
    const set = [];
    document.querySelectorAll('select, #toTop').forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) return;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none') return;
      set.push({ id: el.id || el.tagName, x: r.x, y: r.y, w: r.width, h: r.height });
    });
    const overlaps = [];
    for (let i = 0; i < set.length; i++) for (let j = i + 1; j < set.length; j++) {
      const a = set[i], b = set[j];
      if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) overlaps.push(a.id + ' x ' + b.id);
    }
    return { n: set.length, small: set.filter(s => s.w < 44 || s.h < 44).map(s => s.id + ' ' + Math.round(s.w) + 'x' + Math.round(s.h)), overlaps };
  });

  for (const width of [320, 390]) {
    await p.setViewportSize({ width, height: 900 });
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], qcur: null, hist: [] }));
    });
    await boot();
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1700);
    await p.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); });
    await p.waitForTimeout(900);
    const m = await measure();
    assert.ok(m.n >= 10, 'the measured set has the selects in it (' + m.n + ')');
    assert.deepEqual(m.small, [], 'every select and the back-to-top button is at least 44x44 at ' + width + ' px; still small: ' + m.small.join(', '));
    assert.deepEqual(m.overlaps, [], 'no two tap targets overlap at ' + width + ' px: ' + m.overlaps.join(', '));
  }
});
