// The Recent searches row hides itself whenever the search box has text, and only the box's
// input, focus, chip-click and clear-chip handlers repainted it. Escape cleared the box without
// repainting, so after clearing a search the row stayed hidden until the box was focused again -
// and focusing a box that already has focus fires no focus event. Escape now repaints the row.
// Round 5660.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const mk = (id, t) => ({ id, title: t, dur: 300 });
    localStorage.setItem('vp-library.v1', JSON.stringify({ favs: [mk('favfavfav01', 'Alpha night')], hist: [], queue: [], later: [], qcur: null }));
    localStorage.setItem('vp-search-hist.v1', JSON.stringify(['bravo', 'charl']));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(700);
  const look = () => p.evaluate(() => {
    const row = document.getElementById('rsRow');
    return {
      value: document.getElementById('libSearch').value,
      hidden: row.hidden,
      chips: [...row.querySelectorAll('.chip')].map((c) => c.textContent.trim()).filter((t) => t !== 'Clear'),
      favs: [...document.querySelectorAll('#favList > li')].filter((li) => li.querySelector('.lib-open') && li.style.display !== 'none').length,
    };
  });

  let st = await look();
  assert.equal(st.hidden, false, 'the Recent searches row shows while the box is empty');
  assert.deepEqual(st.chips, ['bravo', 'charl'], 'with the remembered searches (' + JSON.stringify(st.chips) + ')');

  await p.fill('#libSearch', 'alpha');
  await p.waitForTimeout(400);
  st = await look();
  assert.equal(st.hidden, true, 'typing hides the row');
  assert.equal(st.favs, 1, 'and leaves the one matching favourite on screen');

  await p.press('#libSearch', 'Escape');
  await p.waitForTimeout(400);
  st = await look();
  assert.equal(st.value, '', 'Escape empties the box');
  assert.equal(st.hidden, false, 'and the Recent searches row comes back without needing a refocus');
  assert.deepEqual(st.chips, ['bravo', 'charl'], 'with the same searches (' + JSON.stringify(st.chips) + ')');
  assert.equal(st.favs, 1, 'and the lists are unfiltered again');

  // A remembered search still applies from its chip.
  await p.evaluate(() => { const c = [...document.querySelectorAll('#rsChips .chip')].find((b) => b.textContent.trim() === 'bravo'); c.click(); });
  await p.waitForTimeout(500);
  st = await look();
  assert.equal(st.value, 'bravo', 'a chip puts its word back in the box (' + st.value + ')');
  assert.equal(st.hidden, true, 'and the row hides while the box has that word');

  assert.deepEqual(errors, []);
  console.log('PASS Escape brings the recent searches back');
});
