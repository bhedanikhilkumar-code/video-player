// Pressing Enter is the search being used, but only the 1.2s typing timer recorded the word, so
// typing, pressing Enter and clearing with Escape inside that window lost the search entirely -
// the Recent row never offered it again. Enter now records the word outright.
// Round 5661.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const mk = (id, t) => ({ id, title: t, dur: 300 });
    localStorage.setItem('vp-library.v1', JSON.stringify({ favs: [mk('favfavfav01', 'Alpha night'), mk('favfavfav02', 'Bravo anthem')], hist: [], queue: [], later: [], qcur: null }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(700);
  const chips = () => p.evaluate(() => ({
    stored: (() => { try { return JSON.parse(localStorage.getItem('vp-search-hist.v1') || 'null') || []; } catch (e) { return []; } })(),
    shown: [...document.querySelectorAll('#rsChips .chip')].map((c) => c.textContent.trim()).filter((t) => t !== 'Clear'),
  }));

  // Enter records the word at once, before the typing timer could have fired.
  await p.fill('#libSearch', 'alpha');
  await p.press('#libSearch', 'Enter');
  let st = await chips();
  assert.deepEqual(st.stored, ['alpha'], 'Enter remembers the word straight away (' + JSON.stringify(st.stored) + ')');
  await p.press('#libSearch', 'Escape');
  await p.waitForTimeout(500);
  st = await chips();
  assert.deepEqual(st.shown, ['alpha'], 'and the Recent row offers it (' + JSON.stringify(st.shown) + ')');

  // Enter on a word that matches nothing is still not remembered (round 5661 rule).
  await p.fill('#libSearch', 'zzzz');
  await p.press('#libSearch', 'Enter');
  await p.press('#libSearch', 'Escape');
  await p.waitForTimeout(500);
  st = await chips();
  assert.deepEqual(st.stored, ['alpha'], 'a word nothing matches is not remembered (' + JSON.stringify(st.stored) + ')');

  // A second matching search goes to the front.
  await p.fill('#libSearch', 'bravo');
  await p.press('#libSearch', 'Enter');
  await p.press('#libSearch', 'Escape');
  await p.waitForTimeout(500);
  st = await chips();
  assert.deepEqual(st.stored, ['bravo', 'alpha'], 'the newest search leads (' + JSON.stringify(st.stored) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS Enter records the search it ran');
});
