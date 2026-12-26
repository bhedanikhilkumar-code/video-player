// Round 12558 (w15): the day headings and the watched test read the history map, not the history list.
//
// The history list's day headings walk every row and asked findIn over the history for each - 200 rows times a 200-row scan
// on every paint - and watched478 did the same for every row it was asked about. At boot that was 120,000 rows for the
// headings and 90,000 for the watched test, on top of everything else. Both read the map 11368 keeps now.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const mkRows = (n, pre, dur) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i + ' about a fairly ordinary subject', ts: Date.now() - i * 3600000, t: 0, dur: dur || 600 }));

harness(async ({ p, c, boot }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Page.enable');
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__vpFindInCount11368 = true;' });
  const run = async (favs) => {
    const hist = mkRows(200, 'h', 600);
    // three days of history, so the day headings have something to draw, and one watched row
    hist.forEach((h, i) => { h.ts = Date.now() - Math.floor(i / 70) * 86400000 - i * 60000; });
    hist[5].done = true; hist[5].t = 600;
    await p.evaluate((data) => {
      localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histCap395: 200 }));
      localStorage.setItem('vp-library.v1', JSON.stringify(data));
    }, { hist, favs: mkRows(favs, 'f'), later: mkRows(50, 'l'), queue: mkRows(50, 'q') });
    await boot();
    return p.evaluate(() => ({
      rows: window.__vpFindInRows12466 || 0,
      days: document.querySelectorAll('.hist-day').length,
      watchedMarks: document.querySelectorAll('.lib-item .done, .lib-item .watched').length
    }));
  };

  const small = await run(1000);
  const big = await run(10000);
  assert.ok(big.rows <= 150000, 'a boot at 10,000 favourites reads ' + big.rows + ' rows, and this round is supposed to take the 299,300 it was to about 89,000');
  assert.ok(big.days > 0, 'the history list draws no day headings any more, so the heading lookup was dropped rather than moved to the map');

  console.log('PASS round12568: a boot reads ' + small.rows + ' rows at 1,000 favourites and ' + big.rows + ' at 10,000 (299,300 before the round), and the history still draws ' + big.days + ' day headings');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
