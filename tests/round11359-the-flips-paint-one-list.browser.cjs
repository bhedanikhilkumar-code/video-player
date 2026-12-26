// Round 11359 (w15): the search's fold flips paint the list they flipped, not the whole library.
//
// Opening the search flips the favourites fold, and opening it also flips the watch later fold - and each flip called the
// whole library repaint. At 10,000 favourites, the first keystroke of a search rebuilt Recently watched (200 rows), the
// queue and Watch later, and painted the favourites list twice. Only one list answers to each flip. This guard counts what
// that keystroke paints: nothing outside the two folded lists, and the same rows on screen as before.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const mkRows = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i + ' about a fairly ordinary subject', ts: Date.now() - i * 60000, t: 0, dur: 600 }));
const WANT = { histList: 0, queueList: 0, laterList: 51, favList: 154 };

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
    const count = {}; const obs = [];
    ids.forEach((id) => { const el = document.getElementById(id); count[id] = 0; if (!el) return; const m = new MutationObserver((recs) => { count[id] += recs.length; }); m.observe(el, { childList: true }); obs.push(m); });
    const s = document.getElementById('libSearch');
    s.value = 'V'; s.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    await new Promise((res) => setTimeout(res, 600));
    obs.forEach((m) => m.disconnect());
    const rows = (id) => document.querySelectorAll('#' + id + ' .lib-item').length;
    const visible = (id) => [...document.querySelectorAll('#' + id + ' .lib-item')].filter((x) => x.offsetHeight > 0).length;
    return { count, rows: { hist: rows('histList'), later: rows('laterList'), queue: rows('queueList'), fav: rows('favList') }, histVisible: visible('histList'), note: !!document.querySelector('#favList .fav-cap-10014'), summary: (document.getElementById('libSearchMsg') || {}).textContent || '' };
  });

  assert.strictEqual(r.count.histList, WANT.histList, 'the first keystroke of a search rebuilt Recently watched ' + r.count.histList + ' times - a fold it does not answer to');
  assert.strictEqual(r.count.queueList, WANT.queueList, 'the first keystroke rebuilt the queue ' + r.count.queueList + ' times');
  assert.strictEqual(r.count.laterList, WANT.laterList, 'the first keystroke painted Watch later ' + r.count.laterList + ' insertions, not the one paint its own fold needs');
  assert.strictEqual(r.count.favList, WANT.favList, 'the first keystroke painted the favourites list ' + r.count.favList + ' insertions, not the one paint its own fold needs');
  assert.deepStrictEqual(r.rows, { hist: 200, later: 50, queue: 50, fav: 150 }, 'the lists do not hold the rows they held before: ' + JSON.stringify(r.rows));
  assert.strictEqual(r.histVisible, 200, 'Recently watched shows ' + r.histVisible + ' of its 200 rows after the search opened');
  assert.ok(r.note, 'the favourites list no longer says it is showing part of its matches');
  assert.ok(/Favourites 150/.test(r.summary), 'the summary line lost the favourites count: ' + JSON.stringify(r.summary.slice(0, 80)));

  console.log('PASS round11359: the first keystroke paints only the two folded lists - ' + JSON.stringify(r.count) + ' insertions, rows ' + JSON.stringify(r.rows) + ', summary "' + r.summary.replace(/\s+/g, ' ').slice(0, 60) + '"');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
