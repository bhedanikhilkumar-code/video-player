// The playlists card has a find box of its own. When that box is what hides the only match, the card
// says "No playlist matches both the search and the find box." while the line above it said "Nothing
// matches. Try another word." about a word that does match - two surfaces describing one empty state,
// the louder one naming the wrong cause. The line names the filters now and the card names which one.
// Round 5674.
// Round 9003 moved the second half of this pin. This round had the line above the card say "Nothing
// matches while these filters are on." while the card named the find box; the decision since (round 9001)
// is that the card owns the answer, so the line above now goes quiet there instead of describing the same
// empty state in words that call a text box a filter. The pin is that the line does not blame the word.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const mk = (id, t, d) => ({ id, title: t, dur: d });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], later: [], favs: [], hist: [], qcur: null,
    }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'Study', items: [mk('studyitem01', 'Algebra lesson', 600)] },
      { name: 'Music', items: [mk('musicitem01', 'Evening mix', 600)] },
      { name: 'Cooking', items: [mk('cookitem001', 'Dal tadka', 600)] },
      { name: 'Travel', items: [mk('travelitem1', 'Hill drive', 600)] },
    ]));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  await p.waitForTimeout(800);

  const state = () => p.evaluate(() => {
    const vis = () => [...document.querySelectorAll('#plList > li.pl-item')].filter(li => !li.hidden && li.offsetParent !== null).length;
    return {
      msg: (document.getElementById('libSearchMsg') || {}).textContent || '',
      card: (() => { const m = document.getElementById('plFilterMsg'); return m && !m.hidden ? m.textContent.trim() : ''; })(),
      rows: vis(),
    };
  });

  // The find box leaves one playlist on screen; the search word matches a different one, so the two
  // boxes together show nothing. The find box is typed first, so the card's own line has to follow
  // the search rather than wait to be typed in again.
  await p.fill('#plFilterIn', 'music');
  await p.waitForTimeout(500);
  await p.fill('#libSearch', 'study');
  await p.waitForTimeout(800);
  let st = await state();
  assert.equal(st.rows, 0, 'no playlist card is on screen (' + st.rows + ')');
  assert.match(st.card, /No playlist matches both the search and the find box\./, 'the card names the find box (' + st.card + ')');
  assert.doesNotMatch(st.msg, /Try another word/, 'the line above does not blame the word (' + st.msg + ')');
  assert.equal(st.msg, '', 'and it stays quiet while the card answers (' + st.msg + ')');
  assert.ok(!/Try another word/.test(st.msg), 'and stops blaming the word (' + st.msg + ')');

  // The card's own box is the way out, and clearing it brings the playlist back.
  await p.fill('#plFilterIn', '');
  await p.waitForTimeout(800);
  st = await state();
  assert.equal(st.rows, 1, 'clearing the find box shows the matching playlist (' + st.rows + ')');
  assert.match(st.msg, /Playlists 1/, 'and the summary counts it (' + st.msg + ')');

  // A word that matches no playlist gets the plain line, not a claim about filters.
  await p.fill('#plFilterIn', 'music');
  await p.waitForTimeout(500);
  await p.fill('#libSearch', 'nothingmatches');
  await p.waitForTimeout(800);
  st = await state();
  assert.match(st.msg, /Nothing matches\. Try another word\./, 'a word that matches nothing is still told so (' + st.msg + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the line above the playlists stops blaming the word when the find box hid the match');
});
