// Round 11358 (w15): the watch later and history painters are their own functions now, and the library paints exactly what
// it painted before.
//
// This is 11358's refactor guard, with its numbers moved on by 11359. The two painters are lifted out of the library repaint unchanged so
// the next round can paint one list without repainting the others; what has to stay true is that the same keystroke still
// paints the same four lists with the same number of insertions and the same rows. The numbers below were read from the
// bundle before this round at 10,000 favourites, on the first keystroke of a search: they are the same on both sides of
// the move, which is the whole test.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const mkRows = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i + ' about a fairly ordinary subject', ts: Date.now() - i * 60000, t: 0, dur: 600 }));
// Round 11359 (w15): these numbers are what 11358 left on the old code. 11359 stopped the search's fold flips
// repainting the whole library, so the same keystroke now paints only the two folded lists - the numbers below are the ones
// that keystroke produces from 11359 on, and this guard is what says so.
const WANT = { histList: 0, laterList: 51, queueList: 0, favList: 154 };
const WANT_ROWS = { hist: 200, later: 50, queue: 50, fav: 150 };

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
    return { count, rows: { hist: rows('histList'), later: rows('laterList'), queue: rows('queueList'), fav: rows('favList') }, note: !!document.querySelector('#favList .fav-cap-10014') };
  });

  Object.keys(WANT).forEach((k) => assert.strictEqual(r.count[k], WANT[k], 'the first keystroke changed ' + k + ': ' + r.count[k] + ' insertions against ' + WANT[k] + ' before this round'));
  Object.keys(WANT_ROWS).forEach((k) => assert.strictEqual(r.rows[k], WANT_ROWS[k], 'the ' + k + ' list holds ' + r.rows[k] + ' rows against ' + WANT_ROWS[k] + ' before this round'));
  assert.ok(r.note, 'the favourites list no longer says it is showing part of its matches');

  console.log('PASS round11358: the same keystroke paints the same lists - insertions ' + JSON.stringify(r.count) + ', rows ' + JSON.stringify(r.rows));
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
