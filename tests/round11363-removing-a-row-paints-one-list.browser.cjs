// Round 11363 (w15): removing a favourite row paints the favourites list, not the library.
//
// Taking one row out of one list repainted every list - 203 insertions into Recently watched, 51 into the queue and 32 into
// Watch later at 10,000 favourites - and the undo did the same on the way back. Neither list changes. The favourites list is
// painted now, on the removal and on the undo, and the row still comes back where it was.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const mkRows = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i + ' about a fairly ordinary subject', ts: Date.now() - i * 60000, t: 0, dur: 600 }));

harness(async ({ p, boot }) => {
  await p.evaluate((data) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(data));
  }, { hist: mkRows(200, 'h'), favs: mkRows(10000, 'f'), later: mkRows(50, 'l'), queue: mkRows(50, 'q') });
  await boot();

  const r = await p.evaluate(async () => {
    const ids = ['histList', 'laterList', 'queueList', 'favList'];
    const first = () => { const x = document.querySelector('#favList .lib-item'); return x ? x.getAttribute('data-vid') : ''; };
    const run = async (act) => {
      const count = {}; const obs = [];
      ids.forEach((id) => { const el = document.getElementById(id); count[id] = 0; if (!el) return; const m = new MutationObserver((recs) => { count[id] += recs.length; }); m.observe(el, { childList: true }); obs.push(m); });
      act();
      await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
      await new Promise((res) => setTimeout(res, 700));
      obs.forEach((m) => m.disconnect());
      return { count, favRows: document.querySelectorAll('#favList .lib-item').length, histRows: document.querySelectorAll('#histList .lib-item').length, histVisible: [...document.querySelectorAll('#histList .lib-item')].filter((x) => x.offsetHeight > 0).length, first: first() };
    };
    const before = first();
    const removed = await run(() => { const b = document.querySelector('#favList .lib-item .lib-act'); if (b) b.click(); });
    const undoBtn = document.querySelector('.vp-undo');
    const undone = await run(() => { if (undoBtn) undoBtn.click(); });
    return { before, removed, undone, undoPresent: !!undoBtn };
  });

  assert.ok(r.undoPresent, 'the removal offered no undo');
  assert.strictEqual(r.removed.count.histList, 0, 'removing a favourite row rebuilt Recently watched: ' + r.removed.count.histList + ' insertions for a change in the favourites list');
  assert.strictEqual(r.removed.count.queueList, 0, 'removing a favourite row rebuilt the queue: ' + r.removed.count.queueList + ' insertions');
  assert.strictEqual(r.removed.count.laterList, 0, 'removing a favourite row rebuilt Watch later: ' + r.removed.count.laterList + ' insertions');
  assert.ok(r.removed.count.favList > 0, 'removing a favourite row did not repaint the list it changed');
  assert.notStrictEqual(r.removed.first, r.before, 'the row was not removed from the top of the list');
  assert.strictEqual(r.removed.favRows, 30, 'the favourites list holds ' + r.removed.favRows + ' rows after the removal, not the folded 30');
  assert.strictEqual(r.removed.histRows, 200, 'Recently watched lost rows: ' + r.removed.histRows);

  assert.strictEqual(r.undone.count.histList, 0, 'the undo rebuilt Recently watched: ' + r.undone.count.histList + ' insertions');
  assert.strictEqual(r.undone.count.queueList, 0, 'the undo rebuilt the queue: ' + r.undone.count.queueList + ' insertions');
  assert.strictEqual(r.undone.count.laterList, 0, 'the undo rebuilt Watch later: ' + r.undone.count.laterList + ' insertions');
  assert.strictEqual(r.undone.first, r.before, 'the undo did not put the row back at the top: first is ' + r.undone.first + ', removed was ' + r.before);
  assert.strictEqual(r.undone.histVisible, 200, 'Recently watched shows ' + r.undone.histVisible + ' of its 200 rows after the undo');

  console.log('PASS round11363: the removal paints ' + JSON.stringify(r.removed.count) + ' and the undo paints ' + JSON.stringify(r.undone.count) + ', with ' + r.undone.first + ' back at the top and all 200 history rows still shown');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
