// Round 10909 (w15): the page's DOM does not grow with the library.
//
// 10905 took 50,003 nodes off a 10,000-favourite page and 10908 took 20,602 more, and after both the page is 13,981 nodes
// at 1,000 favourites and 13,981 at 10,000 - nothing in the DOM scales with the store any more. That is the property this
// guard holds: whatever a future round builds, it must not put the library into the page.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const mkRows = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i, ts: Date.now() - i * 60000, t: 0, dur: 600 }));
const TOLERANCE = 200;

harness(async ({ p, boot }) => {
  const shape = async (favs) => {
    await p.evaluate((d) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histCap395: 200 }));
      localStorage.setItem('vp-library.v1', JSON.stringify(d));
    }, { hist: mkRows(200, 'h'), favs: mkRows(favs, 'f'), later: mkRows(50, 'l'), queue: mkRows(50, 'q') });
    await boot();
    return p.evaluate(() => {
      const tags = {};
      [...document.getElementsByTagName('*')].forEach((e) => { tags[e.tagName] = (tags[e.tagName] || 0) + 1; });
      return { nodes: document.getElementsByTagName('*').length, tags };
    });
  };

  const small = await shape(1000);
  const big = await shape(10000);

  const grown = Object.keys(big.tags).map((t) => [t, big.tags[t] - (small.tags[t] || 0)]).filter((x) => x[1] > 50).sort((a, b) => b[1] - a[1]);
  assert.strictEqual(grown.length, 0, 'these tags grow with the library: ' + JSON.stringify(grown.slice(0, 5)));
  assert.ok(big.nodes - small.nodes <= TOLERANCE, 'the page is ' + big.nodes + ' nodes at 10,000 favourites against ' + small.nodes + ' at 1,000, a growth of ' + (big.nodes - small.nodes));

  console.log('PASS round10909: ' + small.nodes + ' nodes at 1,000 favourites, ' + big.nodes + ' at 10,000, no tag grows with the store');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
