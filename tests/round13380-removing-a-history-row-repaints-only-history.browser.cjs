// Round 13380 (w15): removing a history row repainted all four lists - 31 rows in Favourites, 201 in History, 31 in Watch later
// and 50 in the queue - when only History changed. This guard removes one history row and counts rows added per list over a
// 2.5 s window, longer than the app's own deferred repaint so the zeroes cannot be the guard measuring its own patience. It
// also proves the row is gone, that its Undo puts it back, and that the two paths a person actually uses are covered.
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
    const counts = { favs: 0, hist: 0, later: 0, queue: 0 };
    const obs = Object.entries(lists).map(([k, id]) => {
      const el = document.getElementById(id);
      if (!el) return null;
      const o = new MutationObserver((recs) => recs.forEach((r) => { if (r.type === 'childList') counts[k] += r.addedNodes.length; }));
      o.observe(el, { childList: true });
      return o;
    });
    const ul = document.getElementById('histList');
    const before = ul.querySelectorAll('li.lib-item').length;
    const remove = Array.from(ul.querySelectorAll('li.lib-item button')).filter((b) => (b.getAttribute('aria-label') || '').indexOf('Remove') === 0)[0];
    if (!remove) return { why: 'no Remove chip on a history row' };
    const id = remove.closest('li.lib-item').getAttribute('data-vid');
    remove.click();
    await new Promise((r) => setTimeout(r, 2500));
    obs.forEach((o) => o && o.disconnect());
    const after = ul.querySelectorAll('li.lib-item').length;
    const gone = !ul.querySelector('li.lib-item[data-vid="' + id + '"]');
    // the undo the removal offered has to put the row back
    // the undo lives in the toast the removal raised; find it there rather than anywhere on the page
    const toast = document.getElementById('vpToast');
    // the toast carries a close button first and the Undo second, so the Undo is the one that says so
    const undo = toast ? Array.from(toast.querySelectorAll('button')).filter((b) => b.offsetParent !== null && /undo/i.test(b.textContent || ''))[0] : null;
    let restored = null;
    if (undo) { undo.click(); await new Promise((r) => setTimeout(r, 800)); restored = !!ul.querySelector('li.lib-item[data-vid="' + id + '"]'); }
    return { counts, before, after, gone, hadUndo: !!undo, restored, id };
  }, LISTS);
  assert.ok(!out.why, out.why);
  assert.ok(out.before > 10, 'the history list painted ' + out.before + ' rows, so this guard cannot see a rebuild');
  assert.ok(out.gone, 'the removed row is still in the history list: ' + JSON.stringify(out));
  assert.ok(out.counts.hist > 0, 'the history list did not repaint after a row was removed: ' + JSON.stringify(out.counts));
  assert.equal(out.counts.favs, 0, 'removing a history row rebuilt ' + out.counts.favs + ' rows in Favourites, which did not change: ' + JSON.stringify(out.counts));
  assert.equal(out.counts.later, 0, 'removing a history row rebuilt ' + out.counts.later + ' rows in Watch later, which did not change: ' + JSON.stringify(out.counts));
  assert.equal(out.counts.queue, 0, 'removing a history row rebuilt ' + out.counts.queue + ' rows in the queue, which did not change: ' + JSON.stringify(out.counts));
  assert.ok(out.hadUndo, 'the removal offered no Undo, so this guard cannot prove the undo path');
  assert.equal(out.restored, true, 'the Undo did not put the removed row back: ' + JSON.stringify(out));
  console.log('PASS round13380: removing one history row built ' + out.counts.hist + ' rows in History and 0 in the other three over 2.5 s, the row went (' + out.before + ' -> ' + out.after + ') and Undo put it back');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
