// Round 15003 (w11): History's "Save unfinished as playlist" saves the rows the card is hiding.
//
// The button built its list from lib.hist and never from the card: with two unfinished history rows and a search that hid
// both, the card showed 0 rows and it still made "Continue watching" with 2 videos and said so. Favourites and Watch
// later have followed the card since rounds 238, 7387 and 5642; history's text export got the same repair in round 14907.
//
// The sentence matters as much as the rows: with every row hidden it must name the filter, and with rows on screen that
// are simply all finished it must still say there are no unfinished videos - a filter sentence there would be a lie.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const seed = async (hist) => {
    await p.evaluate((H) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: H }));
    }, hist);
    await p.reload({ waitUntil: 'load' });
    await p.waitForTimeout(1300);
  };
  const press = async () => {
    await p.evaluate(() => {
      const t = document.getElementById('vpToast'); if (t) t.textContent = '';
      const e = document.getElementById('libError'); if (e) { e.textContent = ''; e.hidden = true; }
      try { if (window.vpExpandSection) window.vpExpandSection('library'); } catch (err) {}
      const b = document.getElementById('histPlBtn');
      const d = b && b.closest('details'); if (d) d.open = true;
      if (b) b.click();
    });
    /* Round 17364 (lane w27) repair: this read the toast and the card's error line once, 900 ms after the press, so a loaded
       box that wrote either later made the guard red on an app that was right. It waits for one of them, up to 4 s, and the
       assertions are unchanged. */
    await p.waitForFunction(() => {
      const t = ((document.getElementById('vpToast') || {}).textContent || '').trim();
      const e = ((document.getElementById('libError') || {}).textContent || '').trim();
      return !!(t || e);
    },null,  { timeout: 4000 }).catch(() => {});
    return p.evaluate(() => {
      const t = document.getElementById('vpToast');
      const e = document.getElementById('libError');
      let pls = [];
      try { pls = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]'); } catch (x) { pls = 'ERR'; }
      const list = Array.isArray(pls) ? pls : [];
      return { toast: t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '',
               err: e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : '',
               made: list.filter((q) => q && /Continue watching/.test(q.name || '')).map((q) => ({ name: q.name, n: (q.items || []).length })) };
    });
  };
  const unfinished = [{ id: 'vid99300001', title: 'Seen one', ts: Date.now(), t: 60 },
                      { id: 'vid99300002', title: 'Seen two', ts: Date.now() - 90000, t: 120 }];

  // 1. the card hides every row: no playlist, and the sentence names the filter
  await seed(unfinished);
  await p.fill('#libSearch', 'zzz');
  await p.waitForTimeout(500);
  const shown = await p.evaluate(() => Array.prototype.filter.call(document.querySelectorAll('#histList li[data-vid]'), (li) => li.style.display !== 'none').length);
  assert.equal(shown, 0, 'the search hides every history row');
  const hidden = await press();
  assert.deepEqual(hidden.made, [], 'no Continue-watching playlist is built from rows the card is hiding, got: ' + JSON.stringify(hidden));
  assert.equal((hidden.err || hidden.toast), 'The filters hide every video - nothing to save.',
    'the refusal names the filter, got: ' + JSON.stringify(hidden));

  // 2. nothing hidden: the unfinished rows still become a playlist, in one tap
  await p.fill('#libSearch', '');
  await p.waitForTimeout(700);
  const saved = await press();
  assert.deepEqual(saved.made, [{ name: 'Continue watching', n: 2 }],
    'the unfinished rows still become a playlist, got: ' + JSON.stringify(saved));

  // 3. rows on screen, none of them unfinished: the sentence is about unfinished videos, not about filters
  await seed([{ id: 'vid99300003', title: 'Done one', ts: Date.now(), done: true },
              { id: 'vid99300004', title: 'Done two', ts: Date.now() - 60000, done: true }]);
  const finished = await press();
  assert.deepEqual(finished.made, [], 'finished rows make no playlist, got: ' + JSON.stringify(finished));
  assert.equal((finished.err || finished.toast), 'No unfinished videos with a saved position yet.',
    'and the sentence is about unfinished videos, got: ' + JSON.stringify(finished));
  console.log('PASS round 15003: the Continue-watching playlist follows the card and names the filter when it is empty');
});
