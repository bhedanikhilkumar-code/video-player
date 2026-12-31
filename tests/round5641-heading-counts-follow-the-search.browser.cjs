// The playlists card keeps its heading while the box has text (round 5631) and the archived shelf
// keeps its own (round 5552), but both kept their raw count - "Saved playlists (2)" over the one
// playlist the search left, "Archived (2)" over one row, while the summary said Playlists 1.
// The count follows the search now and returns to the library's total when the box is cleared.
// Round 5641.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  const seed = () => p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t) => ({ id, title: t, dur: 600, ts: now - 10 });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], later: [], favs: [mk('ffffffffff1', 'Fav jazz one'), mk('ffffffffff2', 'Fav talk two')], hist: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'Evening jazz', items: [{ id: 'pppppppppp1', title: 'Pl talk one' }] },
      { name: 'Morning talk', items: [{ id: 'pppppppppp2', title: 'Pl talk two' }] },
    ]));
    localStorage.setItem('vp-archive388.v1', JSON.stringify([mk('aaaaaaaaaa1', 'Archived jazz tape'), mk('aaaaaaaaaa2', 'Archived talk')]));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  const heads = () => p.evaluate(() => ({
    pl: document.getElementById('lhPlaylists').textContent.trim(),
    arch: document.getElementById('lhArch388').textContent.trim(),
    msg: document.getElementById('libSearchMsg').textContent.trim(),
  }));

  await seed();
  await boot();
  await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(800);

  let h = await heads();
  assert.equal(h.pl, 'Saved playlists (2)', 'with no search the heading counts the library (' + h.pl + ')');
  assert.equal(h.arch, 'Archived (2)', 'and so does the archived heading (' + h.arch + ')');

  // One playlist and one archived row match: both headings count what is on screen.
  await p.fill('#libSearch', 'jazz');
  await p.waitForTimeout(800);
  h = await heads();
  assert.equal(h.pl, 'Saved playlists (1)', 'the playlists heading follows the search (' + h.pl + ')');
  assert.equal(h.arch, 'Archived (1)', 'the archived heading follows the search (' + h.arch + ')');
  assert.ok(/Playlists 1/.test(h.msg) && /Archived 1/.test(h.msg), 'and the summary agrees (' + h.msg + ')');

  // Nothing matches: the heading drops the number rather than claiming the old total.
  await p.fill('#libSearch', 'qqqq');
  await p.waitForTimeout(800);
  h = await heads();
  assert.equal(h.pl, 'Saved playlists', 'an empty match drops the count (' + h.pl + ')');
  assert.equal(h.arch, 'Archived', 'the archived heading drops it too (' + h.arch + ')');

  // Clearing the box puts the library's own counts back.
  await p.fill('#libSearch', '');
  await p.waitForTimeout(800);
  h = await heads();
  assert.equal(h.pl, 'Saved playlists (2)', 'clearing the box restores the playlists count (' + h.pl + ')');
  assert.equal(h.arch, 'Archived (2)', 'clearing the box restores the archived count (' + h.arch + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the heading counts follow the search');
});
