// With the scope picker narrowed to Favourites, a word that only a parked video held opened the
// Archived shelf anyway: an open, empty shelf over "Nothing matches", while the match sat in a list
// the scope was hiding. The shelf opens itself only when it is in scope; the way-out chip still
// leads there.
// Round 5653.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t) => ({ id, title: t, dur: 600, ts: now - 10 });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], later: [], favs: [mk('fffffffff01', 'Fav one')], hist: [] }));
    localStorage.setItem('vp-archive388.v1', JSON.stringify([mk('aaaaaaaaa01', 'Archived zebra tape')]));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(800);
  const look = () => p.evaluate(() => ({
    msg: document.getElementById('libSearchMsg').textContent.trim(),
    chip: (() => { const b = document.getElementById('libSearchAllBtn5551'); return b && b.checkVisibility() ? b.textContent.trim() : null; })(),
    shelf: (() => { const u = document.getElementById('archList388'); return u ? !u.hidden : null; })(),
    rows: [...document.querySelectorAll('#archList388 > li')].filter((li) => li.checkVisibility()).length,
    scope: [...document.querySelectorAll('#libScope button[aria-pressed="true"]')].map((b) => b.dataset.scope),
  }));

  // Out of scope: the shelf stays shut, and the way out is offered.
  await p.evaluate(() => { const b = document.querySelector('#libScope button[data-scope="favs"]'); if (b) b.click(); });
  await p.waitForTimeout(500);
  await p.fill('#libSearch', 'zebra');
  await p.waitForTimeout(900);
  let st = await look();
  assert.equal(st.shelf, false, 'the shelf does not open when the scope leaves it out (' + JSON.stringify(st) + ')');
  assert.equal(st.chip, 'Search all lists', 'and the way out is still offered (' + st.chip + ')');

  // In scope: the search still opens it and shows the row.
  await p.evaluate(() => document.getElementById('libSearchAllBtn5551').click());
  await p.waitForTimeout(900);
  st = await look();
  assert.deepEqual(st.scope, ['all'], 'the chip clears the scope (' + JSON.stringify(st.scope) + ')');
  assert.equal(st.shelf, true, 'and the shelf opens now that it is in scope (' + JSON.stringify(st) + ')');
  assert.equal(st.rows, 1, 'showing the parked match (' + st.rows + ')');
  assert.ok(/Archived 1/.test(st.msg), 'and the summary counts it (' + st.msg + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the archived shelf opens itself only when it is in scope');
});
