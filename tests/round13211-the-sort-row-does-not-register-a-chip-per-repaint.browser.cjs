// Round 13211 (w15): the favourites sort row registered two of its chips inside their own paint, and the row repaints every
// chip it knows - so each sort doubled the registry: one click of the view-sort chip measured 32 ms on the tip and the
// eighteenth 461 ms and climbing, with the post-GC heap 14.7 MB after five sorts, 16.5 after ten, 28.8 after fifteen and
// 417 MB after twenty. This guard counts the paints one click causes, by counting the aria-label writes the paints make, and
// requires the count to stay the same click after click. On the base it doubles; with the chips registered once it holds.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');
const mkRows = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i + ' about a fairly ordinary subject', ts: Date.now() - i * 60000, t: 0, dur: 600 }));
const CLICKS = 8;

harness(async ({ p, boot }) => {
  await p.evaluate((data) => {
    localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(data));
  }, { hist: mkRows(50, 'h'), favs: mkRows(40, 'f'), later: mkRows(10, 'l'), queue: mkRows(5, 'q') });
  await boot();
  const out = await p.evaluate(async (clicks) => {
    const btn = document.getElementById('favSortBtn');
    if (!btn) return { why: 'the view-sort chip is not on the page' };
    // every sort-chip paint ends in a setAttribute('aria-label', ...) on its own button, so counting those counts the paints
    const paints = { n: 0 };
    const real = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function (name, value) {
      if (name === 'aria-label' && this.id && this.id.indexOf('favSort') === 0) paints.n++;
      return real.apply(this, arguments);
    };
    const perClick = [];
    for (let i = 0; i < clicks; i++) {
      paints.n = 0;
      btn.click();
      perClick.push(paints.n);
      await new Promise((r) => setTimeout(r, 60));
    }
    Element.prototype.setAttribute = real;
    return { perClick };
  }, CLICKS);
  assert.ok(!out.why, out.why);
  const first = out.perClick[0];
  assert.ok(first > 0, 'one click painted no sort chip at all, so this guard measured nothing: ' + JSON.stringify(out.perClick));
  assert.equal(out.perClick[CLICKS - 1], first, 'the sort row paints more chips on every click, so its registry grows with use: click 1 painted ' + first + ', click ' + CLICKS + ' painted ' + out.perClick[CLICKS - 1] + ' (' + JSON.stringify(out.perClick) + ')');
  for (let i = 1; i < out.perClick.length; i++) {
    assert.ok(out.perClick[i] <= first, 'paints grew at click ' + (i + 1) + ': ' + JSON.stringify(out.perClick));
  }
  console.log('PASS round13211: every one of ' + CLICKS + ' sort clicks painted ' + first + ' chip(s) - ' + JSON.stringify(out.perClick) + ' - so the row registers its chips once');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
