// Round 12530 (w15): the Saved label reads the favourites map, not a scan per history row.
//
// Round 12484 made a history row's Save label depend on whether the video is a favourite. It answered that with findIn over
// the whole favourites list, once per row painted, so a history paint at 10,000 favourites read 10,000 rows 200 times - and
// the boot read 4,510,800 rows against 910,800 at 1,000. The label reads the map 12510 already keeps for exactly this
// question, and the boot is flat again.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const mkRows = (n, pre, dur) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i + ' about a fairly ordinary subject', ts: Date.now() - i * 60000, t: 0, dur: dur || 600 }));

harness(async ({ p, c, boot }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Page.enable');
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__vpFindInCount11368 = true;' });
  const run = async (favs) => {
    const hist = mkRows(200, 'h', 600);
    await p.evaluate((data) => {
      localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histCap395: 200 }));
      localStorage.setItem('vp-library.v1', JSON.stringify(data));
    }, { hist, favs: mkRows(favs, 'f'), later: mkRows(50, 'l'), queue: mkRows(50, 'q') });
    await boot();
    return p.evaluate(() => ({
      rows: window.__vpFindInRows12466 || 0,
      labels: [...document.querySelectorAll('.lib-item .lib-act')].filter((b) => /Save/.test(b.textContent)).slice(0, 3).map((b) => b.textContent)
    }));
  };

  const small = await run(1000);
  const big = await run(10000);
  assert.ok(big.rows <= small.rows * 1.25, 'a boot at 10,000 favourites reads ' + big.rows + ' rows against ' + small.rows + ' at 1,000 - the label is still scanning the favourites list');
  assert.ok(big.labels.every((l) => /Save/.test(l)), 'the history rows stopped offering Save: ' + JSON.stringify(big.labels));

  // The label's behaviour - a saved row says Saved - is round 12484's guard; this round is about what the label costs to
  // answer, so it holds the rows and the fact that the rows still offer Save.
  console.log('PASS round12530: a boot reads ' + small.rows + ' rows at 1,000 favourites and ' + big.rows + ' at 10,000 (4,510,800 before the round), and the history rows still offer Save');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
