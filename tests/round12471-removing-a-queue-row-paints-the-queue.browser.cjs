// Round 12471 (w15): removing a queue row paints the queue, not the library.
//
// One tap on a queue row's Remove took the row out of a 50-row queue and rebuilt every list in the library: 203 insertions
// into Recently watched, 32 into Watch later and 32 into the favourites list, at 10,000 favourites. None of those lists
// changed. The queue is painted now, on the removal and on the undo, and the queue's own total line is refreshed with it.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const mkRows = (n, pre, dur) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i + ' about a fairly ordinary subject', ts: Date.now() - i * 60000, t: 0, dur: dur || 600 }));

harness(async ({ p, boot }) => {
  await p.evaluate((data) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(data));
  }, { hist: mkRows(200, 'h', 600), favs: mkRows(10000, 'f'), later: mkRows(50, 'l'), queue: mkRows(50, 'q') });
  await boot();

  const before0 = await p.evaluate(() => ({ queue: document.querySelectorAll('#queueList .lib-item').length, time: ((document.getElementById('queueTime') || {}).textContent || '').trim() }));
  const r = await p.evaluate(async () => {
    const ids = ['histList', 'laterList', 'queueList', 'favList'];
    const run = async (act) => {
      const count = {}; const obs = [];
      ids.forEach((id) => { const el = document.getElementById(id); count[id] = 0; if (!el) return; const m = new MutationObserver((recs) => { count[id] += recs.length; }); m.observe(el, { childList: true }); obs.push(m); });
      act();
      await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
      await new Promise((res) => setTimeout(res, 700));
      obs.forEach((m) => m.disconnect());
      return { count, queueRows: document.querySelectorAll('#queueList .lib-item').length, histRows: document.querySelectorAll('#histList .lib-item').length, queueTime: ((document.getElementById('queueTime') || {}).textContent || '').trim() };
    };
    const removed = await run(() => { const b = document.querySelector('#queueList .lib-item .lib-act'); if (b) b.click(); });
    const undoBtn = document.querySelector('.vp-undo');
    const undone = await run(() => { if (undoBtn) undoBtn.click(); });
    return { removed, undone, undoPresent: !!undoBtn };
  });

  assert.ok(r.undoPresent, 'the removal offered no undo');
  assert.strictEqual(r.removed.count.histList, 0, 'removing a queue row rebuilt Recently watched: ' + r.removed.count.histList + ' insertions for a change in the queue');
  assert.strictEqual(r.removed.count.laterList, 0, 'removing a queue row rebuilt Watch later: ' + r.removed.count.laterList + ' insertions');
  assert.strictEqual(r.removed.count.favList, 0, 'removing a queue row rebuilt the favourites list: ' + r.removed.count.favList + ' insertions');
  assert.ok(r.removed.count.queueList > 0, 'the removal did not repaint the list it changed');
  assert.strictEqual(r.removed.queueRows, before0.queue - 1, 'the queue holds ' + r.removed.queueRows + ' rows after the removal, not ' + (before0.queue - 1));
  assert.strictEqual(r.removed.histRows, 200, 'Recently watched lost rows: ' + r.removed.histRows);
  assert.ok(/in queue/.test(r.removed.queueTime), 'the queue total line went quiet after a removal: ' + JSON.stringify(r.removed.queueTime));

  assert.strictEqual(r.undone.count.histList, 0, 'the undo rebuilt Recently watched: ' + r.undone.count.histList + ' insertions');
  assert.strictEqual(r.undone.count.favList, 0, 'the undo rebuilt the favourites list: ' + r.undone.count.favList + ' insertions');
  assert.strictEqual(r.undone.queueRows, before0.queue, 'the undo left the queue at ' + r.undone.queueRows + ' rows, not the ' + before0.queue + ' it had');

  console.log('PASS round12471: the removal paints ' + JSON.stringify(r.removed.count) + ' and the undo paints ' + JSON.stringify(r.undone.count) + ', with the queue back to ' + r.undone.queueRows + ' rows and its line reading "' + r.undone.queueTime + '"');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
