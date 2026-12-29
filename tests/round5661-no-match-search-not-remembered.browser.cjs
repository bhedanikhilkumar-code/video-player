// A recent-search chip says "Search again for <term>" and then delivers an empty list, so a word
// that matches nothing was a dead end the row taught the reader to press. Such a word is no
// longer remembered; a word that matches something still is, and so is one that matches only in
// a list other than the scope on screen.
// Round 5661.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const mk = (id, t) => ({ id, title: t, dur: 300 });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      favs: [mk('favfavfav01', 'Alpha night')], hist: [], queue: [mk('qqqqqqqqqq1', 'Queue jazz hour')], later: [], qcur: null,
    }));
    localStorage.setItem('vp-search-hist.v1', JSON.stringify(['bravo']));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(700);
  const chips = () => p.evaluate(() => ({
    stored: (() => { try { return JSON.parse(localStorage.getItem('vp-search-hist.v1') || 'null') || []; } catch (e) { return []; } })(),
    shown: [...document.querySelectorAll('#rsChips .chip')].map((c) => c.textContent.trim()).filter((t) => t !== 'Clear'),
    msg: (document.getElementById('libSearchMsg') || {}).textContent || '',
  }));

  // A word nothing matches, left to the typing timer.
  await p.fill('#libSearch', 'zzzz');
  await p.waitForTimeout(1600);
  let st = await chips();
  assert.match(st.msg, /Nothing matches/, 'the box says the word matched nothing (' + st.msg + ')');
  assert.deepEqual(st.stored, ['bravo'], 'and the word is not remembered (' + JSON.stringify(st.stored) + ')');

  // A word that matches only a queue row, while the screen shows Favourites.
  await p.evaluate(() => { const c = document.getElementById('libScopeFavs') || document.querySelector('[data-scope="favs"]'); if (c) c.click(); });
  await p.waitForTimeout(400);
  await p.fill('#libSearch', 'jazz');
  await p.waitForTimeout(1600);
  st = await chips();
  assert.deepEqual(st.stored, ['jazz', 'bravo'], 'a word that matches in another list is kept (' + JSON.stringify(st.stored) + ')');

  // Escape brings the row back with the kept words only.
  await p.press('#libSearch', 'Escape');
  await p.waitForTimeout(400);
  st = await chips();
  assert.deepEqual(st.shown, ['jazz', 'bravo'], 'the row offers the kept words (' + JSON.stringify(st.shown) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a search that matched nothing is not remembered');
});
