// The Watch later text and .m3u exports save the card's view, not the whole list - a search or a filter
// leaves rows out of the file on purpose (round 228 and 7366 decided that). The toast still said "Watch
// later saved as a text file" either way, so a search with two matches produced a two-line file that read
// as the list. The sentence names the count now when the file is narrower than the list.
// Round 9455.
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
  const openLibrary = () => p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await openLibrary();
  await p.waitForFunction(() => document.querySelectorAll('#laterList li[data-vid]').length === 3, null, { timeout: 30000 });

  const waitToast = (re) => p.waitForFunction((src) => {
    const t = (document.getElementById('vpToast') || {}).textContent || '';
    return new RegExp(src).test(t);
  }, re.source, { timeout: 20000 });

  // No search: the file is the whole list, and the sentence stays the plain one.
  await p.evaluate(() => document.getElementById('laterTxtBtn').click());
  await waitToast(/Watch later saved as a text file/);
  let said = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.match(said, /Watch later saved as a text file/, 'the plain sentence with nothing narrowing it (' + said.trim() + ')');
  assert.equal(/ of 3 videos/.test(said), false, 'and no count when there is nothing to count (' + said.trim() + ')');

  // A search narrows the file to one row of three: the sentence says so.
  await p.fill('#libSearch', 'jazz');
  await p.waitForFunction(() => {
    const rows = [...document.querySelectorAll('#laterList li[data-vid]')];
    return rows.length === 3 && rows.filter((li) => li.style.display !== 'none').length === 2;
  }, null, { timeout: 30000 });
  await p.evaluate(() => document.getElementById('laterTxtBtn').click());
  await waitToast(/2 of 3 videos/);
  said = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.match(said, /Watch later saved as a text file/, 'the file is still saved (' + said.trim() + ')');
  assert.match(said, /2 of 3 videos - your search and filters narrow the file\./, 'and it says how many of how many (' + said.trim() + ')');

  // The .m3u export next to it does not apply the search - it saves the whole view - so with the search
  // still in the box it holds all three and the plain sentence is the true one. The count appears only when
  // the file really is narrower than the list.
  await p.evaluate(() => document.getElementById('laterM3uBtn330').click());
  await waitToast(/Watch later saved as an \.m3u file/);
  said = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.match(said, /Watch later saved as an \.m3u file/, 'the m3u is saved (' + said.trim() + ')');
  assert.equal(/ of 3 videos/.test(said), false, 'and it claims no loss, because that file holds all three (' + said.trim() + ')');
});
