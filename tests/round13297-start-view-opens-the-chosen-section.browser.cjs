// GUARD-BUDGET: 85 s - measured 24 s alone on 2026-12-22; two reloads, each waiting out the app's own 400 ms scroll. Raised to 85 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// Round 13297 (w6): the Start view chips, measured rather than assumed.
//
// The chips promise that a fresh visit scrolls to the section picked and that Top leaves the page at the top. The
// setting is empty by default and the only test that names it reads the chips to check their translation.
//
// What is driven: the Downloader chip is pressed and the page reloaded - the downloader section must land near the top
// of the viewport with the page scrolled a long way down; then the Top chip is pressed and the page reloaded - the page
// must open at the top with the downloader far below. The section lands 164 px below the viewport top on both sections,
// measured, which is the app's own scroll margin and not a miss.
// Run: NODE_PATH=/tmp/vp6/node_modules node tests/round13297-start-view-opens-the-chosen-section.browser.cjs
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  await c.addInitScript(() => {
    if (location.hostname !== 'localhost') return;
    try {
      localStorage.setItem('vp-tour.v1', '1');
      if (!localStorage.getItem('vp-prefs.v1')) localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({
        qcur: null, queue: [], favs: [], hist: [],
        later: [{ id: 'startrow001', title: 'Saved one' }, { id: 'startrow002', title: 'Saved two' }],
      }));
    } catch (e) {}
  });
  await boot();
  await p.waitForTimeout(1200);

  const place = () => p.evaluate(() => {
    const dl = document.getElementById('dl');
    const chips = document.getElementById('startViewChips318');
    return {
      y: Math.round(window.scrollY),
      top: dl ? Math.round(dl.getBoundingClientRect().top) : -1,
      pressed: chips ? Array.prototype.slice.call(chips.querySelectorAll('.chip')).filter(x => x.getAttribute('aria-pressed') === 'true').map(x => x.dataset.v) : [],
    };
  });
  const press = async (value) => {
    await p.evaluate((v) => {
      const chips = document.getElementById('startViewChips318');
      if (!chips) return;
      const b = Array.prototype.slice.call(chips.querySelectorAll('.chip')).filter(x => x.dataset.v === v)[0];
      if (b) b.click();
    }, value);
    await p.waitForTimeout(300);
  };

  let s = await place();
  assert.equal(s.y, 0, 'a fresh visit with nothing chosen is already scrolled: ' + s.y);
  assert.ok(s.top > 1000, 'the downloader is not far down the page to begin with: top ' + s.top);

  await press('dl');
  s = await place();
  assert.deepEqual(s.pressed, ['dl'], 'the Downloader chip did not stay pressed: ' + JSON.stringify(s.pressed));

  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2000);
  s = await place();
  assert.ok(s.y > 1000, 'with Downloader chosen the page opened at the top: scrollY ' + s.y);
  assert.ok(s.top >= 0 && s.top <= 220, 'the downloader section is not near the top of the viewport: top ' + s.top);
  assert.deepEqual(s.pressed, ['dl'], 'the choice did not survive the reload: ' + JSON.stringify(s.pressed));

  // The browser restores the last scroll position on a reload, so the page is put back at the top before this one: what
  // is measured is whether the app scrolls somewhere by itself with Top chosen, not where the browser left the reader.
  await press('');
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(300);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2000);
  s = await place();
  assert.equal(s.y, 0, 'with Top chosen the app scrolled the page down by itself: scrollY ' + s.y);
  assert.ok(s.top > 1000, 'with Top chosen the downloader is not far down the page: top ' + s.top);
  assert.deepEqual(s.pressed, [''], 'the Top chip did not stay pressed: ' + JSON.stringify(s.pressed));

  console.log('Round 13297: start view: Downloader opens the downloader section, Top opens at the top');
});
