// Round 11368 (w15): the library's per-row lookups find their row in a map, and a boot stops paying for the size of the store.
//
// Seven call sites asked "where is this video in history" once or twice per favourite, on every repaint: 145,134 findIn calls
// in a boot at 10,000 favourites, against 18,934 at 1,000. Each one scanned a 200-row history, so the work grew with the
// library for answers that did not. One map of history by id, holding the rows themselves and rebuilt when the array changes
// shape, answers all of them: 4,334 calls at 10,000 and 4,334 at 1,000 - the same number, which is the point.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const mkRows = (n, pre, dur) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i + ' about a fairly ordinary subject', ts: Date.now() - i * 60000, t: 0, dur: dur || 600 }));

harness(async ({ p, c, boot }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Page.enable');
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__vpFindInCount11368 = true;' });
  const run = async (favs) => {
    const rows = mkRows(favs, 'f');
    // the first 200 favourites are also the history, with a learned length, so every total line has something to say
    const hist = rows.slice(0, 200).map((x) => ({ id: x.id, title: x.title, ts: x.ts, t: 0, dur: 600 }));
    const lat = mkRows(50, 'l', 600).map((x, i) => ({ ...x, id: hist[i % hist.length].id }));
    await p.evaluate((d) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histCap395: 200 }));
      localStorage.setItem('vp-library.v1', JSON.stringify(d));
    }, { hist: hist, favs: rows, later: lat, queue: mkRows(50, 'q') });
    await boot();
    return p.evaluate(() => ({
      hook: typeof window.__vpFindInCalls11368,
      calls: window.__vpFindInCalls11368 || 0,
      laterTime: ((document.getElementById('laterTime') || {}).textContent || '').trim(),
      favTime: ((document.getElementById('favTime') || {}).textContent || '').trim(),
      queueTime: ((document.getElementById('queueTime') || {}).textContent || '').trim(),
      favRows: document.querySelectorAll('#favList .lib-item').length,
      histRows: document.querySelectorAll('#histList .lib-item').length
    }));
  };

  const small = await run(1000);
  const big = await run(10000);

  assert.strictEqual(big.hook, 'number', 'this round is proved by the findIn counter, and the bundle under test has none - the lookups are still scans');
  assert.ok(big.calls <= 5000, 'a boot at 10,000 favourites still makes ' + big.calls + ' findIn calls');
  // Round 11368: the map takes the boot from 145,134 to about 4,300. What is left is the painting-time helpers - buildItem,
  // watched478, queueRowDur and one anon - and about a hundred of those calls still scale with the store (ten per thousand
  // favourites), so the guard allows that slack rather than pretending the property is exact. The bound is what the round
  // bought: anything near the old number fails it.
  assert.ok(big.calls - small.calls <= 200, 'a boot at 10,000 favourites makes ' + big.calls + ' findIn calls against ' + small.calls + ' at 1,000 - the work still grows with the library');
  assert.strictEqual(big.laterTime, small.laterTime, 'the Watch later total changed with the size of the store: ' + JSON.stringify(small.laterTime) + ' against ' + JSON.stringify(big.laterTime));
  assert.ok(/Total length/.test(big.favTime), 'the favourites total line went quiet: ' + JSON.stringify(big.favTime));
  assert.strictEqual(big.favRows, 30, 'the favourites list holds ' + big.favRows + ' rows, not the folded 30');
  assert.strictEqual(big.histRows, 200, 'Recently watched holds ' + big.histRows + ' rows');

  console.log('PASS round11368: ' + small.calls + ' findIn calls at 1,000 favourites and ' + big.calls + ' at 10,000, with the totals reading "' + big.laterTime + '" at both');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
