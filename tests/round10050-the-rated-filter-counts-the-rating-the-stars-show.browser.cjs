// Round 10050: the rated filter counts the rating the stars show.
//
// vp-rate.v1 has nine readers and no cleaning function, so each reader decides for itself what a rating is. The stars, the
// average, the spread and the clear-ratings count all take a whole number from 1 to 5; the search operator is:rated takes
// any positive number. So a store holding 9 for a video reads as unrated on every surface that draws a star and as rated in
// the library search, which lists a video whose rating the app does not show.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = (rating) => p.evaluate((r) => {
    const lib = { favs: [{ id: 'aaaaaaaaaaa', title: 'Alpha' }], later: [], hist: [], queue: [], pls: [] };
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    localStorage.setItem('vp-rate.v1', JSON.stringify({ aaaaaaaaaaa: r }));
  }, rating);
  const search = async (q) => {
    await p.evaluate((v) => {
      const el = document.getElementById('libSearch');
      el.value = v;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }, q);
    /* Round 17466 (lane w27): this typed the query and read the line after a fixed 500 ms inside the page, so a box that
       took longer to filter read the line from before the query and called a healthy app broken. The line is waited for -
       both a match and "Nothing matches these rules" write it. */
    await p.waitForFunction(() => { const m = document.getElementById('libSearchMsg'); return !!m && (m.textContent || '').trim() !== ''; }, null, { timeout: 15000 });
    return p.evaluate(() => {
      const rows = Array.prototype.filter.call(document.querySelectorAll('.lib-item'), (n) => !n.hidden && n.offsetParent !== null).map((n) => (n.textContent || '').replace(/\s+/g, ' ').trim());
      return { rows: rows, msg: (document.getElementById('libSearchMsg') || {}).textContent || '' };
    });
  };

  await seed(3);
  await boot();
  // Round 17466 (lane w27): a flat 1,200 ms after the boot and then a read, so a box that took longer to boot called a
  // healthy app broken. The search box the next step types into is waited for.
  await p.waitForFunction(() => !!document.getElementById('libSearch'), null, { timeout: 60000 });

  const starred = await search('is:rated');
  assert.match(starred.msg, /Showing 1 of 1/, 'a video rated 3 is listed by is:rated: ' + JSON.stringify(starred));

  await seed(9);
  await boot();
  // Round 17466 (lane w27): a flat 1,200 ms after the boot and then a read, so a box that took longer to boot called a
  // healthy app broken. The search box the next step types into is waited for.
  await p.waitForFunction(() => !!document.getElementById('libSearch'), null, { timeout: 60000 });

  const broken = await search('is:rated');
  assert.match(broken.msg, /Nothing matches these rules/, 'a 9 is not a rating the app shows, so is:rated matches nothing: ' + JSON.stringify(broken));

  assert.deepEqual(errors, []);
  console.log('PASS the rated filter counts the rating the stars show');
}).catch(e => { console.error(e); process.exitCode = 1; });
