// Round 13458 (w15): a queue action paints the queue, not every list.
// Measured before the fix on one add+clear: 402 rows rebuilt in Recently watched, 4,550 click listeners added and 0 removed,
// 1.255 MB of heap per cycle against a 0.004 MB control. The guard measures the counts, not a memory threshold, and it runs
// the two earlier narrowing rounds in the same pass so a fix here cannot quietly undo them.
const assert = require('node:assert/strict');
const harness = require('./round538-harness.cjs');
const mkRows = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i + ' about a fairly ordinary subject', ts: Date.now() - Math.floor(i / 50) * 86400000 - (i % 50) * 60000, t: 30, dur: 600 }));
const HIST = 400;
const WATCHERS = 'click';
harness(async ({ p, boot }) => {
  await p.addInitScript(() => {
    window.__c = { adds: 0, removes: 0 };
    const A = EventTarget.prototype.addEventListener, R = EventTarget.prototype.removeEventListener;
    EventTarget.prototype.addEventListener = function (type) { if (String(type) === 'click') window.__c.adds++; return A.apply(this, arguments); };
    EventTarget.prototype.removeEventListener = function (type) { if (String(type) === 'click') window.__c.removes++; return R.apply(this, arguments); };
    window.__rows = { hist: 0, fav: 0, later: 0, queue: 0 };
    window.__watch = () => {
      if (window.__obs) return;
      window.__obs = new MutationObserver((recs) => {
        for (const r of recs) {
          const host = r.target && r.target.closest ? r.target.closest('#histList,#favList,#laterList,#queueList') : null;
          const id = host ? host.id : '';
          if (!id) continue;
          const k = id === 'histList' ? 'hist' : id === 'favList' ? 'fav' : id === 'laterList' ? 'later' : 'queue';
          window.__rows[k] += r.addedNodes.length;
        }
      });
      ['histList', 'favList', 'laterList', 'queueList'].forEach((id) => { const el = document.getElementById(id); if (el) window.__obs.observe(el, { childList: true, subtree: true }); });
    };
  });
  await p.evaluate((data) => {
    localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 400 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(data));
  }, { hist: mkRows(HIST, 'h'), favs: mkRows(300, 'f'), later: mkRows(100, 'l'), queue: mkRows(50, 'q') });
  await boot();
  const reset = () => p.evaluate(() => { window.__watch(); window.__c = { adds: 0, removes: 0 }; window.__rows = { hist: 0, fav: 0, later: 0, queue: 0 }; });
  const read = () => p.evaluate(() => ({ ...window.__c, rows: { ...window.__rows } }));
  const settle = (ms) => new Promise((r) => setTimeout(r, ms));

  // 1. one queue add + clear
  await reset();
  await p.evaluate(() => document.getElementById('histQueueBtn').click());
  await settle(150);
  await p.evaluate(() => document.getElementById('clearQueueBtn').click());
  await settle(150);
  const q = await read();
  console.log('queue add+clear: click listeners added ' + q.adds + ', removed ' + q.removes + '; rows rebuilt hist ' + q.rows.hist + ', fav ' + q.rows.fav + ', later ' + q.rows.later + ', queue ' + q.rows.queue);
  assert.equal(q.rows.hist, 0, 'a queue add+clear rebuilds no row of Recently watched, and it rebuilt ' + q.rows.hist);
  assert.equal(q.rows.fav, 0, 'nor of Favourites, and it rebuilt ' + q.rows.fav);
  assert.equal(q.rows.later, 0, 'nor of Watch later, and it rebuilt ' + q.rows.later);
  assert.ok(q.adds <= 400, 'and it registers no more than a queue-sized set of click listeners, and it registered ' + q.adds);
  assert.ok(q.rows.queue > 0, 'while the queue itself is painted: ' + q.rows.queue + ' row(s)');

  // 2. the queue still shows what was added, and the bar with it
  const shown = await p.evaluate(() => {
    document.getElementById('histQueueBtn').click();
    return new Promise((res) => setTimeout(() => res({
      rows: document.querySelectorAll('#queueList li.lib-item').length,
      prog: (document.querySelector('#qProg') || {}).textContent || '',
    }), 200));
  });
  console.log('after an add: queue rows ' + shown.rows + ', bar "' + String(shown.prog).trim() + '"');
  assert.ok(shown.rows > 0, 'the queue shows the row that was just added');

  // 3. 13375: a Watch later sort paints Watch later, not the other lists
  await reset();
  const sorted = await p.evaluate(() => { const b = document.getElementById('laterSortAzBtn'); if (!b) return false; b.click(); return true; });
  assert.ok(sorted, 'the Watch later sort control is on the page');
  await settle(400);
  const later = await read();
  console.log('watch-later sort: rows rebuilt hist ' + later.rows.hist + ', fav ' + later.rows.fav + ', later ' + later.rows.later);
  assert.equal(later.rows.hist, 0, 'a Watch later sort rebuilds no history row (13375), and it rebuilt ' + later.rows.hist);
  assert.equal(later.rows.fav, 0, 'nor a favourites row (13375), and it rebuilt ' + later.rows.fav);

  // 4. 13380 and 13447: removing a history row paints history, and its day headers stay
  await reset();
  const before = await p.evaluate(() => document.querySelectorAll('#histList .lib-item').length);
  const removed = await p.evaluate(() => {
    const ul = document.getElementById('histList');
    const b = Array.from(ul.querySelectorAll('li.lib-item button')).filter((x) => (x.getAttribute('aria-label') || '').indexOf('Remove') === 0)[0];
    if (!b) return false; b.click(); return true;
  });
  assert.ok(removed, 'a history row carries the Remove control');
  await settle(400);
  const hist = await read();
  const days = await p.evaluate(() => document.querySelectorAll('#histList .hist-day').length);
  console.log('history removal: rows rebuilt hist ' + hist.rows.hist + ', fav ' + hist.rows.fav + ', later ' + hist.rows.later + '; day headers ' + days + ' (was ' + before + ' rows)');
  assert.ok(hist.rows.hist > 0, 'the removal paints the history list it changed');
  assert.equal(hist.rows.fav, 0, 'and not Favourites (13380), and it rebuilt ' + hist.rows.fav);
  assert.equal(hist.rows.later, 0, 'nor Watch later (13380), and it rebuilt ' + hist.rows.later);
  assert.ok(days > 0, 'and the day headers are still painted (13447), and there were ' + days);
  console.log('round13458: a queue action paints the queue, and 13375/13380/13447 still hold');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
