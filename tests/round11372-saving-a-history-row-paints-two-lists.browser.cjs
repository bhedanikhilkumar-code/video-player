// Round 11372 (w15): saving a history row as a favourite paints the two lists it changes.
//
// The Save chip on a history row adds the video to favourites and fills that row's own star - two lists. It repainted every
// list in the library: at 10,000 favourites, 203 insertions into Recently watched, 32 into Watch later and 51 into the queue,
// for a change in two of the four. Watch later and the queue do not move now, and both lists that do change are still right.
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

  const before = await p.evaluate(() => ({
    favRows: document.querySelectorAll('#favList .lib-item').length,
    histRows: document.querySelectorAll('#histList .lib-item').length,
    foldMore: (() => { const f = document.querySelector('#favList .fav-fold-row'); const m = f ? /(\d+)/.exec(f.textContent || '') : null; return m ? Number(m[1]) : null; })()
  }));
  const r = await p.evaluate(async () => {
    const ids = ['histList', 'laterList', 'queueList', 'favList'];
    const count = {}; const obs = [];
    ids.forEach((id) => { const el = document.getElementById(id); count[id] = 0; if (!el) return; const m = new MutationObserver((recs) => { count[id] += recs.length; }); m.observe(el, { childList: true }); obs.push(m); });
    const b = document.querySelector('#histList .lib-item .lib-act');
    b.click();
    await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    await new Promise((res) => setTimeout(res, 800));
    obs.forEach((m) => m.disconnect());
    return {
      count,
      favRows: document.querySelectorAll('#favList .lib-item').length,
      histRows: document.querySelectorAll('#histList .lib-item').length,
      histStar: (() => { const row = document.querySelector('#histList .lib-item'); const s = row && row.querySelector('.fav-row-chip'); return s ? s.textContent : null; })(),
      firstFav: (() => { const row = document.querySelector('#favList .lib-item'); return row ? row.getAttribute('data-vid') : null; })(),
      foldMore: (() => { const f = document.querySelector('#favList .fav-fold-row'); const m = f ? /(\d+)/.exec(f.textContent || '') : null; return m ? Number(m[1]) : null; })()
    };
  });

  assert.strictEqual(r.count.laterList, 0, 'saving a history row rebuilt Watch later: ' + r.count.laterList + ' insertions for a change in the favourites list and that row');
  assert.strictEqual(r.count.queueList, 0, 'saving a history row rebuilt the queue: ' + r.count.queueList + ' insertions');
  assert.ok(r.count.favList > 0, 'the save did not repaint the favourites list it changed');
  assert.ok(r.count.histList > 0, 'the save did not repaint the history list whose row it changed');
  // the list is folded at 30, so adding one to a 10,000-row list still shows 30 - what changes is which video is first
  assert.strictEqual(r.favRows, before.favRows, 'the favourites list holds ' + r.favRows + ' rows after the save, against ' + before.favRows + ' before');
  assert.strictEqual(r.histRows, before.histRows, 'Recently watched lost rows: ' + r.histRows + ' against ' + before.histRows);
  assert.strictEqual(r.foldMore, before.foldMore + 1, 'the favourites list did not gain the saved video: its fold row says ' + JSON.stringify(r.foldMore) + ' against ' + JSON.stringify(before.foldMore));

  console.log('PASS round11372: the save paints ' + JSON.stringify(r.count) + ', the favourites list gained the video (' + before.foldMore + ' -> ' + r.foldMore + ' more) and Recently watched kept its ' + r.histRows + ' rows');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
