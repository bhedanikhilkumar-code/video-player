// Round 14183 (w15): opening a card calls addHistory, and addHistory repainted the whole library to put one row on top of
// Recently watched. Measured on the base: one open made 1,623 insertions, 1,325 of them into Favourites, Watch later and the
// queue - three lists that cannot have changed - and the lists were rebuilt node for node. History now paints alone, the
// queue paints for its playing marker, and the day headings and the finished-count line are written directly.
// This guard asserts the lists that did not change are the same nodes afterwards, not merely the same rows: a repaint that
// rebuilds 20 identical favourites rows passes a count check and is the defect. It also asserts what the open does change -
// the opened video is the first history row, the day headings are still there - so a fast open that renders differently fails.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');
const mkRows = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i + ' about a fairly ordinary subject', ts: Date.now() - i * 3600000, t: 20, dur: 600 }));
harness(async ({ p, c, boot }) => {
  await p.evaluate((data) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(data));
  }, { hist: mkRows(60, 'h'), favs: mkRows(20, 'f'), later: mkRows(10, 'l'), queue: mkRows(5, 'q') });
  await boot();
  await new Promise((r) => setTimeout(r, 1200));
  const out = await p.evaluate(async () => {
    // Favourites and Watch later cannot change when a card opens; the queue can, because its row marks what is playing.
    const lists = ['#favList', '#laterList', '#queueList'];
    const rowsOf = (sel) => Array.prototype.slice.call(document.querySelectorAll(sel + ' li'));
    const before = {};
    lists.forEach((sel) => { before[sel] = rowsOf(sel); });
    const beforeVids = {};
    lists.forEach((sel) => { beforeVids[sel] = before[sel].map((li) => li.getAttribute('data-vid') || ''); });
    const histDaysBefore = document.querySelectorAll('#histList li.hist-day').length;
    const finBefore = (document.getElementById('histFinLine') || {}).textContent || '';
    const histCountBefore = document.querySelectorAll('#histList li.lib-item').length;
    // every childList change in the three lists that cannot have changed
    const seen = {};
    const obs = lists.map((sel) => {
      seen[sel] = 0;
      const mo = new MutationObserver((recs) => { for (const r of recs) if (r.type === 'childList') seen[sel]++; });
      mo.observe(document.querySelector(sel), { childList: true });
      return mo;
    });
    const opened = document.querySelector('#histList li.lib-item');
    const openedVid = opened.getAttribute('data-vid') || '';
    const t0 = performance.now();
    opened.querySelector('.lib-open').click();
    const handlerMs = Math.round(performance.now() - t0);
    await new Promise((r) => setTimeout(r, 400));
    obs.forEach((mo) => mo.disconnect());
    const same = {};
    lists.forEach((sel) => {
      const now = rowsOf(sel);
      same[sel] = now.length === before[sel].length && now.every((li, i) => li === before[sel][i] && li.isConnected);
    });
    const nowVids = {};
    lists.forEach((sel) => { nowVids[sel] = rowsOf(sel).map((li) => li.getAttribute('data-vid') || ''); });
    const firstHist = document.querySelector('#histList li.lib-item');
    return {
      handlerMs, seen, same,
      rowsUnchanged: JSON.stringify(nowVids) === JSON.stringify(beforeVids),
      histDaysBefore, histDaysAfter: document.querySelectorAll('#histList li.hist-day').length,
      finBefore, finAfter: (document.getElementById('histFinLine') || {}).textContent || '',
      histCountBefore, histCountAfter: document.querySelectorAll('#histList li.lib-item').length,
      openedVid, firstHistVid: firstHist && firstHist.getAttribute('data-vid')
    };
  });
  assert.strictEqual(out.seen['#favList'], 0, 'opening a card rebuilt Favourites, which cannot have changed');
  assert.strictEqual(out.seen['#laterList'], 0, 'opening a card rebuilt Watch later, which cannot have changed');
  assert.strictEqual(out.same['#favList'], true, 'Favourites shows the same videos but not the same nodes, so it was rebuilt');
  assert.strictEqual(out.same['#laterList'], true, 'Watch later shows the same videos but not the same nodes, so it was rebuilt');
  assert.ok(out.rowsUnchanged, 'the three untouched lists changed order or content');
  assert.strictEqual(out.histDaysAfter, out.histDaysBefore, 'the day headings went missing from Recently watched');
  assert.strictEqual(out.finAfter, out.finBefore, 'the finished-count line was left stale by the open');
  assert.strictEqual(out.histCountAfter, out.histCountBefore, 'the history row count moved without a row being added or dropped');
  assert.strictEqual(out.firstHistVid, out.openedVid, 'the opened video is not the first row of Recently watched');
  console.log('PASS round14183: one open left ' + out.seen['#favList'] + ' mutations in Favourites, ' + out.seen['#laterList'] + ' in Watch later and '
    + out.seen['#queueList'] + ' in the queue, the same ' + out.histCountAfter + ' history rows with ' + out.histDaysAfter + ' day headings, '
    + 'and the opened video at the top; handler ' + out.handlerMs + ' ms');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
