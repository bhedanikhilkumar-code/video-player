// The card's "Save as text file" has followed the search since round 5643, and the ".m3u" button added
// beside it did not - so the same card offered two files with different contents, one of them holding
// rows the card was hiding. The .m3u follows the search now, like its text sibling, and the toast names
// the count when the file is narrower than the list (round 9455's sentence).
// Round 9456.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, title, ts) => ({ id, title, dur: 600, ts });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], favs: [], hist: [],
      later: [mk('llllllllll1', 'Jazz night', now - 10), mk('llllllllll2', 'Cooking pasta', now - 20), mk('llllllllll3', 'Jazz trio', now - 30)]
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForFunction(() => document.querySelectorAll('#laterList li[data-vid]').length === 3, null, { timeout: 30000 });

  // Capture the file the button builds, without touching how it is built.
  await p.evaluate(() => {
    window.__cap9456 = null;
    const orig = URL.createObjectURL.bind(URL);
    URL.createObjectURL = function (blob) {
      try { blob.text().then(function (t) { window.__cap9456 = t; }); } catch (e) {}
      return orig(blob);
    };
  });

  await p.fill('#libSearch', 'jazz');
  await p.waitForFunction(() => {
    const rows = [...document.querySelectorAll('#laterList li[data-vid]')];
    return rows.length === 3 && rows.filter((li) => li.style.display !== 'none').length === 2;
  }, null, { timeout: 30000 });

  await p.evaluate(() => document.getElementById('laterM3uBtn330').click());
  await p.waitForFunction(() => {
    const t = (document.getElementById('vpToast') || {}).textContent || '';
    return /2 of 3 videos/.test(t);
  }, null, { timeout: 20000 });
  const said = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.match(said, /Watch later saved as an \.m3u file/, 'the m3u is saved (' + said.trim() + ')');
  assert.match(said, /2 of 3 videos - your search and filters narrow the file\./, 'and it says how many of how many (' + said.trim() + ')');

  await p.waitForFunction(() => window.__cap9456 !== null, null, { timeout: 20000 });
  const file = await p.evaluate(() => window.__cap9456);
  assert.match(file, /^#EXTM3U/, 'the file is an m3u (' + String(file).slice(0, 30) + ')');
  const urls = String(file).split('\n').filter((l) => /^https?:/.test(l));
  assert.equal(urls.length, 2, 'and it holds the two rows the card is showing (' + urls.length + ')');
  assert.equal(/Cooking pasta/.test(file), false, 'not the row the search hides (' + String(file).replace(/\n/g, ' | ') + ')');
});
