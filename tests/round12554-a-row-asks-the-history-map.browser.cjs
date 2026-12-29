// Round 12551 (w15): a row asks the history map whether it is in Recently watched, not the history list.
//
// Every row of every list - 1,070 of them at boot - asked findIn over Recently watched to draw its watched state, so a boot read
// 510,800 rows at 10,000 favourites and 513,300 at 1,000. The map 11368 keeps answers the same question with the same
// first-row-wins rule, and the boot reads 296,800.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const mkRows = (n, pre, dur) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i + ' about a fairly ordinary subject', ts: Date.now() - i * 60000, t: 0, dur: dur || 600 }));

harness(async ({ p, c, boot }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Page.enable');
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__vpFindInCount11368 = true;' });
  const run = async (favs) => {
    const hist = mkRows(200, 'h', 600);
    // the first history row is half watched, so the row for it has to draw a progress bar
    hist[0].t = 300;
    await p.evaluate((data) => {
      localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histCap395: 200 }));
      localStorage.setItem('vp-library.v1', JSON.stringify(data));
    }, { hist, favs: mkRows(favs, 'f'), later: mkRows(50, 'l'), queue: mkRows(50, 'q') });
    await boot();
    return p.evaluate(() => ({
      rows: window.__vpFindInRows12466 || 0,
      progressBars: document.querySelectorAll('.cont-prog').length,
      watchedPills: document.querySelectorAll('.lib-item .done, .lib-item .watched').length
    }));
  };

  const small = await run(1000);
  const big = await run(10000);
  assert.ok(big.rows <= 350000, 'a boot at 10,000 favourites reads ' + big.rows + ' rows, and this round is supposed to take the 510,800 it was to about 297,000');
  assert.ok(big.progressBars > 0, 'no row draws its half-watched bar any more, so the row lost the history lookup instead of speeding it up');

  console.log('PASS round12554: a boot reads ' + small.rows + ' rows at 1,000 favourites and ' + big.rows + ' at 10,000 (510,800 before the round), and the half-watched row still draws its bar');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
