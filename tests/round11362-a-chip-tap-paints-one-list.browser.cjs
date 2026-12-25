// Round 11362 (w15): a tap that changes one list paints one list.
//
// Pinning a favourite changes Favourites - the pin sorts that row to the top - and it repainted the whole library, so one
// tap rebuilt Recently watched (200 rows), the queue and Watch later to move one row. Clearing the search box did the same
// to close a fold that only Favourites answers to. Measured at 10,000 favourites, before this round: a pin tap made 203
// insertions into Recently watched and 51 into the queue; the clear made 203 and 51 again. After it: zero in both.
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
    const run = async (act) => {
      const count = {}; const obs = [];
      ids.forEach((id) => { const el = document.getElementById(id); count[id] = 0; if (!el) return; const m = new MutationObserver((recs) => { count[id] += recs.length; }); m.observe(el, { childList: true }); obs.push(m); });
      act();
      await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
      await new Promise((res) => setTimeout(res, 700));
      obs.forEach((m) => m.disconnect());
      const rows = [...document.querySelectorAll('#favList .lib-item')];
      return {
        count,
        favRows: rows.length,
        firstVid: rows[0] ? rows[0].getAttribute('data-vid') : '',
        firstPinned: rows[0] ? !!rows[0].querySelector('.pin-chip.on') : false,
        histRows: document.querySelectorAll('#histList .lib-item').length,
        histVisible: [...document.querySelectorAll('#histList .lib-item')].filter((x) => x.offsetHeight > 0).length,
        note: !!document.querySelector('#favList .fav-cap-10014')
      };
    };
    const thirdVid = () => { const rows = document.querySelectorAll('#favList .lib-item'); return rows[2] ? rows[2].getAttribute('data-vid') : ''; };
    const target = thirdVid();
    const pinned = await run(() => { const rows = document.querySelectorAll('#favList .lib-item'); const b = rows[2] && rows[2].querySelector('.pin-chip'); if (b) b.click(); });
    const s = document.getElementById('libSearch');
    s.value = 'V'; s.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((res) => setTimeout(res, 900));
    const cleared = await run(() => { s.value = ''; s.dispatchEvent(new Event('input', { bubbles: true })); });
    return { target, pinned, cleared };
  });

  assert.strictEqual(r.pinned.count.histList, 0, 'a pin tap rebuilt Recently watched: ' + r.pinned.count.histList + ' insertions for a change in the favourites list');
  assert.strictEqual(r.pinned.count.queueList, 0, 'a pin tap rebuilt the queue: ' + r.pinned.count.queueList + ' insertions');
  assert.strictEqual(r.pinned.count.laterList, 0, 'a pin tap rebuilt Watch later: ' + r.pinned.count.laterList + ' insertions');
  assert.ok(r.pinned.count.favList > 0, 'the pin tap did not repaint the list it changed');
  assert.strictEqual(r.pinned.firstVid, r.target, 'the pinned row did not move to the top of the list: first is ' + r.pinned.firstVid + ', pinned was ' + r.target);
  assert.strictEqual(r.pinned.favRows, 30, 'the favourites list holds ' + r.pinned.favRows + ' rows after a pin tap, not the folded 30');
  assert.strictEqual(r.pinned.histRows, 200, 'Recently watched lost rows: ' + r.pinned.histRows);

  assert.strictEqual(r.cleared.count.histList, 0, 'clearing the box rebuilt Recently watched: ' + r.cleared.count.histList + ' insertions');
  assert.strictEqual(r.cleared.count.queueList, 0, 'clearing the box rebuilt the queue: ' + r.cleared.count.queueList + ' insertions');
  assert.strictEqual(r.cleared.favRows, 30, 'the favourites list holds ' + r.cleared.favRows + ' rows after clearing, not the folded 30');
  assert.strictEqual(r.cleared.note, false, 'the cap sentence is still under the rows after the box was cleared');
  assert.strictEqual(r.cleared.histVisible, 200, 'Recently watched shows ' + r.cleared.histVisible + ' of its 200 rows after clearing');

  console.log('PASS round11362: a pin tap paints ' + JSON.stringify(r.pinned.count) + ' and moves ' + r.target + ' to the top; clearing paints ' + JSON.stringify(r.cleared.count) + ' with the folded 30 rows back');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
