// Round 13336 (w15): a sort on Favourites repainted all four lists. Measured on 300 favourites with 200 in History and 50 in
// the queue, one tap on Sort A to Z built 460 rows: 63 mutation records in Favourites, 403 in History, 62 in Watch later and
// 553 in the queue, to reorder one list of 30. A favourite toggle on the same tree was already right - one list, 47 records,
// none in the other three - so that is the control: this guard requires rows in the favourites list and none in the other
// three, on a sort, and it requires the sort to have actually happened and the row under the person to keep the focus.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');
const mkRows = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + String.fromCharCode(65 + (i % 26)) + i + ' about a fairly ordinary subject', ts: Date.now() - i * 60000, t: 0, dur: 600 }));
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
    const rowsAdded = () => ({ favs: 0, hist: 0, later: 0, queue: 0 });
    const watch = (counts) => Object.entries(lists).map(([k, id]) => {
      const el = document.getElementById(id);
      if (!el) return null;
      const o = new MutationObserver((recs) => {
        recs.forEach((r) => { if (r.type === 'childList') counts[k] += r.addedNodes.length; });
      });
      o.observe(el, { childList: true });
      return o;
    });
    const res = {};
    const measure = async (name, fn) => {
      const counts = rowsAdded();
      const obs = watch(counts);
      fn();
      await new Promise((r) => setTimeout(r, 700));
      obs.forEach((o) => o && o.disconnect());
      res[name] = counts;
    };
    const fav = document.getElementById('favList');
    const firstTitle = () => { const li = fav.querySelector('li.lib-item'); return li ? (li.textContent || '').slice(0, 24) : null; };
    const before = firstTitle();
    await measure('toggle', () => { const c = fav.querySelector('li.lib-item .chip'); if (c) c.click(); });
    // focus a favourites row's chip, then sort: round 9010 says the person keeps their place, so the focus comes back
    const rowChip = fav.querySelector('li.lib-item .lib-act');
    if (rowChip) rowChip.focus();
    const focusedVid = rowChip ? (rowChip.closest('li.lib-item') || {}).getAttribute && rowChip.closest('li.lib-item').getAttribute('data-vid') : null;
    await measure('sort', () => { const b = document.getElementById('favSortAzBtn'); if (b) b.click(); });
    const after = firstTitle();
    const activeRow = document.activeElement && document.activeElement.closest ? document.activeElement.closest('li.lib-item') : null;
    const order = Array.from(fav.querySelectorAll('li.lib-item')).slice(0, 4).map((li) => (li.textContent || '').trim().slice(0, 12));
    return { res, before, after, focusedVid, focusRowVid: activeRow ? activeRow.getAttribute('data-vid') : null, order, favRows: fav.querySelectorAll('li.lib-item').length };
  }, LISTS);
  const t = out.res.toggle, s = out.res.sort;
  assert.ok(out.favRows > 3, 'the favourites list painted ' + out.favRows + ' rows, so this guard cannot see a rebuild');
  assert.ok(t.favs > 0, 'a favourite toggle built no rows in the favourites list, so the control case is not the case it claims: ' + JSON.stringify(t));
  assert.equal(t.hist + t.later + t.queue, 0, 'a favourite toggle already rebuilt another list, so this guard cannot tell a sort from a toggle: ' + JSON.stringify(t));
  assert.ok(s.favs > 0, 'the sort built no rows in the favourites list, so nothing was repainted and the sort did not happen: ' + JSON.stringify(s));
  assert.equal(s.hist, 0, 'a sort on Favourites rebuilt ' + s.hist + ' rows in the History list, which did not change order: ' + JSON.stringify(s));
  assert.equal(s.later, 0, 'a sort on Favourites rebuilt ' + s.later + ' rows in Watch later, which did not change order: ' + JSON.stringify(s));
  assert.equal(s.queue, 0, 'a sort on Favourites rebuilt ' + s.queue + ' rows in the queue, which did not change order: ' + JSON.stringify(s));
  assert.notEqual(out.before, out.after, 'the favourites list reads the same after the sort, so the order did not change: ' + JSON.stringify(out.order));
  assert.equal(out.focusRowVid, out.focusedVid, 'the row under the person lost the focus when the list was rebuilt: ' + JSON.stringify({ focusedVid: out.focusedVid, focusRowVid: out.focusRowVid }));
  console.log('PASS round13336: a favourite toggle built ' + t.favs + ' rows in favourites and none elsewhere, and a Sort A to Z built ' + s.favs + ' rows in favourites and ' + (s.hist + s.later + s.queue) + ' in the other three, with the order changed (' + JSON.stringify(out.order) + ') and the row under the person still focused');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
