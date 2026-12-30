// GUARD-BUDGET: 120 s - two boots (one favourite, then an empty list), one press each, 320 px
/* Round 15434 (lane w17): Select videos keeps its panel on screen and does not jump on an empty list. */
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();
const A = 'वीडियो-नोट्स Video notes 2026 🎬 example.com∕a∕very∕long∕path∕file-name-here';

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const seed = async (withFav) => {
    const now = Date.now();
    await p.evaluate(({ a, now, withFav }) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({
        queue: [], favs: withFav ? [{ id: 'dQw4w9WgXcQ', title: a }] : [], later: [], qcur: null,
        hist: [{ id: 'dQw4w9WgXcQ', title: a, t: 30, dur: 600, ts: now - 60000 }]
      }));
    }, { a: A, now, withFav });
    await boot();
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
  };

  const press = async () => {
    const before = await p.evaluate(() => {
      const b = document.getElementById('selBtn');
      if (!b) return { err: 'no Select videos button' };
      b.scrollIntoView({ block: 'center' });
      return { scrollY: Math.round(scrollY), btnY: Math.round(b.getBoundingClientRect().y) };
    });
    await p.waitForTimeout(250);
    await p.evaluate(() => { const b = document.getElementById('selBtn'); if (b) b.click(); });
    await p.waitForTimeout(1200);
    const after = await p.evaluate(() => {
      const panel = document.getElementById('selPanel');
      const pr = panel ? panel.getBoundingClientRect() : null;
      const firstRow = document.querySelector('#favList li.lib-item, #laterList li.lib-item');
      const rr = firstRow ? firstRow.getBoundingClientRect() : null;
      return {
        scrollY: Math.round(scrollY),
        panelBox: pr ? { y: Math.round(pr.y), h: Math.round(pr.height), w: Math.round(pr.width) } : null,
        panelInView: pr ? (pr.height > 2 && pr.bottom > 0 && pr.top < innerHeight) : false,
        rowInView: rr ? (rr.height > 2 && rr.bottom > 0 && rr.top < innerHeight) : null,
        expanded: document.getElementById('selBtn') ? document.getElementById('selBtn').getAttribute('aria-expanded') : null
      };
    });
    return { before, after };
  };

  await p.setViewportSize({ width: 320, height: 900 });

  // 1. a list with a row: the panel must stay on screen, and the row it acts on must be on screen too
  await seed(true);
  const withRow = await press();
  assert.ok(!withRow.before.err, 'the Select videos button exists');
  assert.equal(withRow.after.expanded, 'true', 'the press opened the panel');
  assert.ok(withRow.after.panelInView, 'the panel is on screen after the press: ' + JSON.stringify(withRow.after.panelBox));
  assert.ok(withRow.after.rowInView === true, 'the first row to tick is on screen too');

  // 2. an empty list: nothing to scroll to, so the page must not move
  await seed(false);
  const empty = await press();
  assert.ok(empty.after.panelInView, 'the panel is on screen even when the list is empty: ' + JSON.stringify(empty.after.panelBox));
  const moved = Math.abs(empty.after.scrollY - empty.before.scrollY);
  assert.ok(moved <= 4, 'an empty list does not move the page (moved ' + moved + ' px from ' + empty.before.scrollY + ' to ' + empty.after.scrollY + ')');
});
