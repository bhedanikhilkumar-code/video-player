// Round 14992 (w31): the library search counts every favourite that matches, not the 150 rows the list draws.
//
// Measured on the base at 390x844 - and since round 15035 this guard sets that width itself. Until then the harness
// gave it its default window (1280x720), so the guard measured a width its header did not name; at 390 the harness
// also runs a second coarse-pointer pass, which the budget below covers.
//
// The base measurement, unchanged: the summary's per-list parts counted drawn rows, and the favourites list draws at most
// FAV_MATCH_CAP10014 (150) at a time. 149 and 150 matching favourites read right; 151, 200 and 400 all read
// "Favourites 150". A search over a big library therefore under-reported every time the cap was hit, and the only
// sentence explaining the gap said "a video can be in more than one list", which was not the reason.
//
// The guard pins the count to the store: it seeds a known number of matching favourites, reads the line, and compares the
// number on screen with the number the store holds - at 149, 150, 151, 200 and 400 - then clears the box and checks the
// line goes back to its usual state.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const seed = (matches, others) => Array.from({ length: matches + others }, (_, i) => ({
  id: 'f' + String(i).padStart(10, '0'),
  title: i < matches ? ('match row ' + i) : ('other row ' + i),
  ts: 1000 + i,
}));

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(1000);
    const line = () => p.evaluate(() => {
      const el = document.getElementById('libSearchMsg');
      return el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '[missing]';
    });
    const setFavs = async (favs) => {
      await p.evaluate((rows) => {
        localStorage.clear();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: rows, later: [], hist: [], qcur: 0 }));
      }, favs);
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForTimeout(1200);
    };
    const search = async (q) => {
      await p.evaluate((qq) => {
        const el = document.getElementById('libSearch');
        el.value = qq;
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }, q);
      await p.waitForTimeout(700);
      return line();
    };

    const seen = [];
    for (const n of [149, 150, 151, 200, 400]) {
      await setFavs(seed(n, 50));
      const text = await search('match');
      seen.push({ n, text });
      const m = text.match(/Favourites (\d+)/);
      assert.ok(m, 'the line names a favourites count at ' + n + ' matches: ' + JSON.stringify(text));
      assert.equal(Number(m[1]), n, 'the favourites count is the number the store matches, not the drawn rows (' + n + ' matches): ' + JSON.stringify(text));
      if (n > 150) {
        assert.match(text, /the favourites list shows 150 at a time/, 'past the cap the line says why the parts exceed the headline (' + n + '): ' + JSON.stringify(text));
        assert.doesNotMatch(text, /a video can be in more than one list/, 'the cap is not explained as a duplicate row (' + n + '): ' + JSON.stringify(text));
      } else {
        assert.doesNotMatch(text, /at a time/, 'under the cap there is no cap note (' + n + '): ' + JSON.stringify(text));
      }
    }

    // Clearing the box puts the line back to its usual state, with no count left behind.
    const cleared = await search('');
    assert.equal(cleared, '', 'clearing the search empties the summary: ' + JSON.stringify(cleared));

    // And a query that matches nothing still says so.
    const none = await search('zzzz-nothing-matches');
    assert.match(none, /Nothing matches/, 'a word that matches nothing says so: ' + JSON.stringify(none));

    console.log('PASS search-counts-every-favourite: ' + seen.map((x) => x.n + ' -> ' + JSON.stringify(x.text)).join(' | ') +
      '; cleared -> ' + JSON.stringify(cleared) + '; no match -> ' + JSON.stringify(none));
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
