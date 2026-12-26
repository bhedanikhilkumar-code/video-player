// Round 9003: with the Playlists scope on, a word that matches one playlist and the card's own find box
// hiding it, the card said "No playlist matches." while the line above said "Nothing matches while these
// filters are on." Two answers to one question, and the second called a text box a filter - no filter chip
// can turn the find box off. The card owns the answer (round 9001), so the line above stays quiet.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    const lists = [];
    for (let i = 1; i <= 7; i++) lists.push({ name: 'List ' + i, items: [], ts: i });
    lists.push({ name: 'alpha list', items: [], ts: 9 });
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify(lists));
    localStorage.setItem('vp-library.v1', JSON.stringify({ favs: [], queue: [], later: [], hist: [] }));
  });
  await boot();
  const look = () => p.evaluate(() => ({
    line: (document.getElementById('libSearchMsg') || {}).textContent.trim(),
    card: (() => { const e = document.getElementById('plFilterMsg'); return e && !e.hidden ? e.textContent.trim() : ''; })(),
    shown: [...document.querySelectorAll('#plList > li.pl-item')].filter((li) => !li.hidden && li.style.display !== 'none').length
  }));

  await p.click('#libScope button[data-scope="playlists"]');
  await p.fill('#libSearch', 'alpha');
  await p.waitForTimeout(700);
  let st = await look();
  assert.equal(st.shown, 1, 'the word matches the one playlist');
  assert.equal(st.card, '', 'and nothing is wrong yet');

  // The find box hides the match: the card names it, and the line above does not call it a filter.
  await p.fill('#plFilterIn', 'zzz');
  await p.waitForTimeout(700);
  st = await look();
  assert.equal(st.shown, 0, 'the find box hides the match');
  assert.equal(st.card, 'No playlist matches.', 'the card names the box (' + st.card + ')');
  assert.equal(st.line, '', 'and the line above does not say the same thing, or call the box a filter (' + st.line + ')');

  // Clearing the find box brings the row back and the line returns to counting.
  await p.fill('#plFilterIn', '');
  await p.waitForTimeout(700);
  st = await look();
  assert.match(st.line, /Showing 1 of 8 matching rows/, 'the count is back (' + st.line + ')');
  console.log('PASS the find box is not called a filter, and the card answers alone');
}).catch((e) => { console.error(e); process.exitCode = 1; });
