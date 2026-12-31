// GUARD-BUDGET: 120 s - it boots the page once, presses the top-rated chip on three unrated favourites, then with a
// search that hides them all, and reads the line under the card both times.
// Run: node tests/round16689-top-rated-names-the-missing-ratings.browser.cjs
// Round 16689 (w2): the favourites chip "Queue top rated" said "The filters hide every video - nothing to save." over
// three favourites drawn with no search on - nothing was filtered, and none of them was rated 4 or 5, which is the real
// reason it had nothing to add. Measured at 390x844.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.addInitScript(() => {
    try {
      if (!localStorage.getItem('vp-guard-seeded')) {
        Object.keys(localStorage).forEach((k) => { if (k.indexOf('vp-') === 0) localStorage.removeItem(k); });
        localStorage.setItem('vp-guard-seeded', '1');
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
        const f = ['a', 'b', 'c'].map((x, i) => ({ id: 'vid0' + x + '00000' + x, title: 'Clip ' + x.toUpperCase(), ts: i }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: f, later: [], hist: [] }));
      }
    } catch (e) {}
  });
  const line = () => p.evaluate(() => { const e = document.getElementById('libError'); return e ? (e.textContent || '').trim().slice(0, 160) : ''; });
  const press = () => p.evaluate(() => { const b = document.getElementById('favQueueTopBtn'); if (b) b.click(); });
  const queued = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length);

  await boot();
  await p.waitForTimeout(1600);
  await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
  await p.waitForTimeout(800);
  const drawn = await p.evaluate(() => document.querySelectorAll('#favList li[data-vid]').length);
  assert.ok(drawn >= 3, 'the guard starts with three favourites drawn, got ' + drawn);

  await press();
  await p.waitForTimeout(900);
  const noRating = await line();
  assert.match(noRating, /rated 4 or 5/i, 'three unrated favourites name the missing ratings: ' + JSON.stringify(noRating));
  assert.doesNotMatch(noRating, /filter/i, 'and do not blame a filter that is not on: ' + JSON.stringify(noRating));
  assert.equal(await queued(), 0, 'nothing was queued');

  const typed = await p.evaluate(() => {
    const box = document.getElementById('libSearch');
    if (!box) return 'no box';
    box.value = 'zzzz-no-such-video';
    box.dispatchEvent(new Event('input', { bubbles: true }));
    return 'typed';
  });
  assert.equal(typed, 'typed', 'the library search is there to narrow the card');
  await p.waitForTimeout(1000);
  await press();
  await p.waitForTimeout(900);
  const filtered = await line();
  assert.match(filtered, /filters hide every video/i, 'a search that really hides them all says so: ' + JSON.stringify(filtered));
  assert.equal(await queued(), 0, 'and still queues nothing');
  assert.deepEqual(errors, [], 'no page errors');
  console.log('PASS the top-rated chip names the missing ratings, and only blames the filters when a search hides the card');
});
