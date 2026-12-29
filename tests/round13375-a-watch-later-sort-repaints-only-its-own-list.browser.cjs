// Round 13375 (w15): a sort on Watch later repainted all four lists - 31 rows in Favourites, 202 in History, 31 in Watch later
// and 50 in the queue. It could not be narrowed the way 13336 and 13355 narrowed the favourites chips, because
// paintLater11358(markUpTo) needs the "Mark watched up to here" builder, which lived inside renderLib; the builder is at module
// level now and a Watch later paint helper exists. This guard drives both Watch later sort chips and requires rows in Watch
// later and none in the other three over a 2.5 s window - longer than the app's own deferred repaint, so the zeroes cannot be
// the guard measuring its own patience - and it proves the default path still paints all four lists.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');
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
    const res = {};
    const measure = async (name, fn) => {
      const counts = { favs: 0, hist: 0, later: 0, queue: 0 };
      const obs = Object.entries(lists).map(([k, id]) => {
        const el = document.getElementById(id);
        if (!el) return null;
        const o = new MutationObserver((recs) => recs.forEach((r) => { if (r.type === 'childList') counts[k] += r.addedNodes.length; }));
        o.observe(el, { childList: true });
        return o;
      });
      const order = () => Array.from(document.querySelectorAll('#laterList li.lib-item')).slice(0, 3).map((li) => (li.textContent || '').trim().slice(0, 8));
      const before = order();
      const chip = document.querySelector('#laterList li.lib-item .lib-act');
      if (chip) chip.focus();
      const focusedVid = chip && chip.closest('li.lib-item') ? chip.closest('li.lib-item').getAttribute('data-vid') : null;
      const ok = fn();
      await new Promise((r) => setTimeout(r, 2500));
      obs.forEach((o) => o && o.disconnect());
      const activeRow = document.activeElement && document.activeElement.closest ? document.activeElement.closest('li.lib-item') : null;
      res[name] = { counts, ok: ok !== false, before, after: order(), focusedVid, focusRowVid: activeRow ? activeRow.getAttribute('data-vid') : null };
    };
    await measure('laterSortAz', () => { const b = document.getElementById('laterSortAzBtn'); if (!b) return false; b.click(); return true; });
    await measure('laterSortLen', () => { const b = document.getElementById('laterSortLenBtn'); if (!b) return false; b.click(); return true; });
    const fold = Array.from(document.querySelectorAll('#favList button')).filter((b) => (b.textContent || '').indexOf('Show all') === 0)[0];
    await measure('default', () => { if (!fold) return false; fold.click(); return true; });
    return res;
  }, LISTS);
  for (const name of ['laterSortAz', 'laterSortLen']) {
    const r = out[name];
    assert.ok(r.ok, name + ' was not on the page');
    assert.ok(r.counts.later > 0, name + ' built no rows in Watch later, so nothing was repainted: ' + JSON.stringify(r.counts));
    const spill = r.counts.favs + r.counts.hist + r.counts.queue;
    assert.equal(spill, 0, name + ' rebuilt ' + spill + ' rows in lists that did not change order: ' + JSON.stringify(r.counts));
    assert.notDeepEqual(r.before, r.after, name + ' left Watch later in the same order, so the sort did not happen: ' + JSON.stringify(r));
    assert.equal(r.focusRowVid, r.focusedVid, name + ' lost the focus on the row under the person: ' + JSON.stringify(r));
  }
  const d = out.default.counts;
  assert.equal(Object.keys(d).filter((k) => d[k] > 0).length, 4, 'a no-argument renderLib no longer repaints every list: ' + JSON.stringify(d));
  console.log('PASS round13375: laterSortAz ' + JSON.stringify(out.laterSortAz.counts) + ', laterSortLen ' + JSON.stringify(out.laterSortLen.counts) + ' over 2.5 s each, and the default path still painted all four ' + JSON.stringify(d));
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
