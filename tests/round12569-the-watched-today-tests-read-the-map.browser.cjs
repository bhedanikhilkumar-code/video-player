// Round 12569 (w15): the two isDone tests read the history map, not the history list.
//
// Today's list and the smart pool each asked whether a video was watched today, and each answer walked Recently watched - 180
// calls over a 200-row history at boot, 36,000 rows. Both read the map 11368 keeps now, which answers with the same
// first-row-wins rule.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const mkRows = (n, pre, dur) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i + ' about a fairly ordinary subject', ts: Date.now() - i * 60000, t: 0, dur: dur || 600 }));

harness(async ({ p, c, boot }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Page.enable');
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__vpFindInCount11368 = true;' });
  const run = async (favs) => {
    const hist = mkRows(200, 'h', 600);
    hist.slice(0, 10).forEach((h) => { h.done = true; h.t = 600; h.ts = Date.now() - 3600000; });
    await p.evaluate((data) => {
      localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histCap395: 200 }));
      localStorage.setItem('vp-library.v1', JSON.stringify(data));
    }, { hist, favs: mkRows(favs, 'f'), later: mkRows(50, 'l'), queue: mkRows(50, 'q') });
    await boot();
    return p.evaluate(() => ({
      rows: window.__vpFindInRows12466 || 0,
      items: document.querySelectorAll('.lib-item').length
    }));
  };

  const small = await run(1000);
  const big = await run(10000);
  assert.ok(big.rows <= 65000, 'a boot at 10,000 favourites reads ' + big.rows + ' rows, and this round is supposed to take the 89,300 it was to about 53,000');
  assert.ok(big.items > 300, 'the lists stopped drawing rows, so the watched test was dropped rather than moved to the map: ' + big.items);

  console.log('PASS round12569: a boot reads ' + small.rows + ' rows at 1,000 favourites and ' + big.rows + ' at 10,000 (89,300 before the round), with ' + big.items + ' rows still drawn');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
