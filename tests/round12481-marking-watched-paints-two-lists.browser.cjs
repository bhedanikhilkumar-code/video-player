// Round 12481 (w15): marking watched up to a row paints the lists it changes, not the queue and the rest.
//
// The checkmark-and-up chip on a history row marks that row and every unwatched row above it as watched: Recently watched
// changes, and the favourites rows for those videos change their dimmed state. It repainted the whole library - 203
// insertions into Recently watched, 32 into Watch later and 50 into the queue at 10,000 favourites. Watch later and the
// queue are untouched by the action and are untouched by the repaint now.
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

  const before = await p.evaluate(() => ({ histRows: document.querySelectorAll('#histList .lib-item').length }));
  const r = await p.evaluate(async () => {
    const ids = ['histList', 'laterList', 'queueList', 'favList'];
    const count = {}; const obs = [];
    ids.forEach((id) => { const el = document.getElementById(id); count[id] = 0; if (!el) return; const m = new MutationObserver((recs) => { count[id] += recs.length; }); m.observe(el, { childList: true }); obs.push(m); });
    const rows = document.querySelectorAll('#histList .lib-item');
    const row = rows[3];
    const chip = row && [...row.querySelectorAll('.chip')].find((x) => /\u2714/.test(x.textContent || ''));
    if (chip) chip.click();
    await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    await new Promise((res) => setTimeout(res, 900));
    obs.forEach((m) => m.disconnect());
    const toastEl = document.querySelector('.vp-undo');
    return {
      count,
      histRows: document.querySelectorAll('#histList .lib-item').length,
      undoPresent: !!toastEl
    };
  });

  assert.strictEqual(r.count.queueList, 0, 'marking watched rebuilt the queue: ' + r.count.queueList + ' insertions');
  assert.strictEqual(r.count.laterList, 0, 'marking watched rebuilt Watch later: ' + r.count.laterList + ' insertions');
  assert.ok(r.count.histList > 0, 'marking watched did not repaint the history list it changed');
  assert.ok(r.count.favList > 0, 'marking watched did not repaint the favourites rows whose watched state it changed');
  assert.strictEqual(r.histRows, before.histRows, 'Recently watched lost rows: ' + r.histRows + ' against ' + before.histRows);
  assert.ok(r.undoPresent, 'the action offered no undo');

  console.log('PASS round12481: marking watched paints ' + JSON.stringify(r.count) + ' with Recently watched keeping its ' + r.histRows + ' rows and the undo offered');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
