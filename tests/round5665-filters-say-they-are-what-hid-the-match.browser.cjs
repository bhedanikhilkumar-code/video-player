// With a length or row filter hiding the only match, the search line still said "Nothing matches.
// Try another word." about a word that does match, while the chip beside it said "Turn off length
// filters" - the sentence blamed the word and the chip blamed the filter. When the filters are what
// emptied the screen, the line now says so.
// Round 5665.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const mk = (id, t, d) => ({ id, title: t, dur: d });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      favs: [mk('favfavfav01', 'Alpha long', 600), mk('favfavfav02', 'Bravo short', 30)], hist: [], queue: [], later: [], qcur: null,
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(700);
  const look = () => p.evaluate(() => ({
    chip: (() => { const b = document.getElementById('favLenBtn304'); return b ? b.textContent.trim() : ''; })(),
    msg: (document.getElementById('libSearchMsg') || {}).textContent || '',
    off: (() => { const b = document.getElementById('libSearchLenOffBtn5556'); return b ? { hidden: b.hidden, text: b.textContent.trim() } : null; })(),
    rows: [...document.querySelectorAll('#favList > li')].filter((li) => li.querySelector('.lib-open') && li.style.display !== 'none').length,
  }));

  // A word nothing matches, with no filter on: the word really is the thing to change.
  await p.fill('#libSearch', 'zzzz');
  await p.waitForTimeout(700);
  let st = await look();
  assert.equal(st.msg, 'Nothing matches. Try another word.', 'an unmatched word is still the word to change (' + st.msg + ')');

  // The length filter hides the only match: the filter is the reason, not the word.
  await p.fill('#libSearch', 'bravo');
  await p.waitForTimeout(500);
  st = await look();
  assert.equal(st.msg, 'Showing 1 of 2 matching rows. \u00b7 Favourites 1', 'the match shows while no filter is on (' + st.msg + ')');
  await p.evaluate(() => { const b = document.getElementById('favLenBtn304'); b.click(); b.click(); b.click(); });
  await p.waitForTimeout(700);
  st = await look();
  assert.match(st.chip, /over 30 min/, 'the length filter is on (' + st.chip + ')');
  assert.equal(st.rows, 0, 'and it hides the short match (' + st.rows + ')');
  assert.equal(st.msg, 'Nothing matches while these filters are on.', 'the line names the filters, not the word (' + st.msg + ')');
  assert.equal(st.off.hidden, false, 'and the way out is offered (' + JSON.stringify(st.off) + ')');

  // The way out turns the filter off and the match comes back.
  await p.evaluate(() => document.getElementById('libSearchLenOffBtn5556').click());
  await p.waitForTimeout(700);
  st = await look();
  assert.equal(st.rows, 1, 'turning the filter off shows the match again (' + st.rows + ')');
  assert.match(st.msg, /Showing 1 of 2 matching rows/, 'and the line counts it (' + st.msg + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the search line names the filters when they hid the match');
});
