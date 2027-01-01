// Round 9879 (w15): the Video of the day card made a large favourites list unopenable.
//
// Its paint built the pool with `c.filter(function (x, i) { return i < (c.length - cands().filter(...).length); })` -
// calling cands() once per item, and cands() itself walks every favourite with a findIn over the history. So the cost
// was quadratic in the favourites list, and it ran at boot whether or not the card was ever opened.
//
// Measured before the fix, one browser at a time: 2,000 favourites took 27.5 s to reach __vpMainOk325 (control with 50
// favourites: 5.3 s), and 5,000 never reached it inside 60 s in two attempts. A CPU profile of the 2,000 case put
// 21 s of the 27.5 s in this card's paint and its findIn.
//
// Row 1 is the boot at 2,000 favourites. Row 2 is the card's own paint, timed on its own so the number belongs to the
// card rather than to the boot. Row 3 is the control: the same card at 50 favourites, which must stay quick.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const mkRows = (n, pre) => Array.from({ length: n }, (_, i) => ({
  id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11),
  title: 'Video ' + i + ' about a fairly ordinary subject',
  ts: Date.now() - i * 60000, t: 30, dur: 600,
}));

harness(async ({ p, boot }) => {
  const seed = (favs) => p.evaluate((data) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(data));
  }, { hist: mkRows(200, 'h'), favs: mkRows(favs, 'f'), later: mkRows(50, 'l'), queue: mkRows(50, 'q') });

  // Row 1: 2,000 favourites boot inside a ceiling the card's own cost cannot meet.
  await seed(2000);
  const bootMs = await boot();
  assert.ok(bootMs < 20000, 'booting with 2,000 favourites took ' + bootMs + ' ms; the daily-pick card walks every favourite once per item');

  // Row 2: the card's own paint, on its own.
  const paintMs = await p.evaluate(async () => {
    const card = document.getElementById('dailyPickCard');
    if (!card) return -1;
    const t = performance.now();
    card.open = true;
    for (let i = 0; i < 2000; i++) { if ((document.getElementById('dpTitle') || {}).textContent) break; await new Promise((r) => setTimeout(r, 5)); }
    return Math.round(performance.now() - t);
  });
  assert.ok(paintMs >= 0, 'the Video of the day card is not on the page any more - re-read this round before trusting it');
  assert.ok(paintMs < 1500, 'the Video of the day card took ' + paintMs + ' ms to paint over 2,000 favourites');

  // Row 3: the control - the same card at 50 favourites.
  await seed(50);
  const small = await boot();
  const smallPaint = await p.evaluate(async () => {
    const card = document.getElementById('dailyPickCard');
    const t = performance.now();
    card.open = true;
    for (let i = 0; i < 2000; i++) { if ((document.getElementById('dpTitle') || {}).textContent) break; await new Promise((r) => setTimeout(r, 5)); }
    return Math.round(performance.now() - t);
  });
  assert.ok(smallPaint < 1500, 'the control paint took ' + smallPaint + ' ms over 50 favourites');

  console.log('PASS round9879: 2,000 favourites boot in ' + bootMs + ' ms and the daily-pick card paints in ' + paintMs + ' ms (control: ' + small + ' ms boot, ' + smallPaint + ' ms paint)');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
