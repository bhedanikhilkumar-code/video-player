// Round 13355 (w15): the favourites length sort ends in renderLib(), so it repainted all four lists - 31 rows in Favourites,
// 202 in History, 31 in Watch later and 50 in the queue - the same waste 13336 removed from the A to Z chip. The sort is
// shared with Watch later, so the list to repaint is a parameter now and the Watch later caller keeps the old behaviour.
// This guard counts rows added per list on one tap of the favourites length chip: rows in Favourites, none in the other three,
// the order actually changed, and the row under the person still focused.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');
// the length sort needs known, differing lengths or it refuses with "Lengths are not learned yet"
const mkRows = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + String.fromCharCode(65 + (i % 26)) + i + ' about a fairly ordinary subject', ts: Date.now() - i * 60000, t: 0, dur: 120 + ((i * 37) % 900) }));
const LISTS = { favs: 'favList', hist: 'histList', later: 'laterList', queue: 'queueList' };

harness(async ({ p, boot }) => {
  await p.evaluate((data) => {
    localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 400 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(data));
  }, { hist: mkRows(200, 'h'), favs: mkRows(300, 'f'), later: mkRows(40, 'l'), queue: mkRows(50, 'q') });
  await boot();
  await p.evaluate(() => new Promise((r) => setTimeout(r, 700)));
  const out = await p.evaluate(async (lists) => {
    const counts = { favs: 0, hist: 0, later: 0, queue: 0 };
    const obs = Object.entries(lists).map(([k, id]) => {
      const el = document.getElementById(id);
      if (!el) return null;
      const o = new MutationObserver((recs) => recs.forEach((r) => { if (r.type === 'childList') counts[k] += r.addedNodes.length; }));
      o.observe(el, { childList: true });
      return o;
    });
    const fav = document.getElementById('favList');
    const order = () => Array.from(fav.querySelectorAll('li.lib-item')).slice(0, 4).map((li) => (li.textContent || '').trim().slice(0, 10));
    const before = order();
    const rowChip = fav.querySelector('li.lib-item .lib-act');
    if (rowChip) rowChip.focus();
    const focusedVid = rowChip && rowChip.closest('li.lib-item') ? rowChip.closest('li.lib-item').getAttribute('data-vid') : null;
    const btn = document.getElementById('favSortLenBtn');
    if (btn) btn.click();
    await new Promise((r) => setTimeout(r, 800));
    obs.forEach((o) => o && o.disconnect());
    const activeRow = document.activeElement && document.activeElement.closest ? document.activeElement.closest('li.lib-item') : null;
    return { counts, before, after: order(), focusedVid, focusRowVid: activeRow ? activeRow.getAttribute('data-vid') : null, rows: fav.querySelectorAll('li.lib-item').length };
  }, LISTS);
  const c = out.counts;
  assert.ok(out.rows > 3, 'the favourites list painted ' + out.rows + ' rows, so this guard cannot see a rebuild');
  assert.ok(c.favs > 0, 'the length sort built no rows in the favourites list, so nothing was repainted: ' + JSON.stringify(out));
  assert.equal(c.hist, 0, 'a length sort on Favourites rebuilt ' + c.hist + ' rows in the History list, which did not change order: ' + JSON.stringify(c));
  assert.equal(c.later, 0, 'a length sort on Favourites rebuilt ' + c.later + ' rows in Watch later, which did not change order: ' + JSON.stringify(c));
  assert.equal(c.queue, 0, 'a length sort on Favourites rebuilt ' + c.queue + ' rows in the queue, which did not change order: ' + JSON.stringify(c));
  assert.notDeepEqual(out.before, out.after, 'the favourites list reads the same after the length sort, so the order did not change: ' + JSON.stringify(out));
  assert.equal(out.focusRowVid, out.focusedVid, 'the row under the person lost the focus when the list was rebuilt: ' + JSON.stringify(out));
  console.log('PASS round13355: a favourites length sort built ' + c.favs + ' rows in favourites and ' + (c.hist + c.later + c.queue) + ' in the other three, with the order changed (' + JSON.stringify(out.after) + ') and the row under the person still focused');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
