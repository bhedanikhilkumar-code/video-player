// Run: node tests/round14597-saved-searches-survive-a-load.browser.cjs
// Round 14597 (w12): a saved search survives the next load.
//
// A saved search is something a person typed and kept. The store's own reader parses an ARRAY of strings
// (JSON.parse(getItem(KEY) || "[]"), then Array.isArray), but round 14510 added the key to the corrupt-store cleaner's
// object-only list - so at every load the cleaner called a real store damage: bytes copied to vp-corrupt-..., the key
// dropped, and the person told "Could not read your saved searches. Starting fresh." with the searches gone.
const assert = require('node:assert/strict');
const R = __dirname + '/';
require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  const SEED = ['lo fi study', 'gujarati bhajan'];
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate((seed) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-saved-searches.v1', JSON.stringify(seed));
  }, SEED);
  await boot();
  await p.waitForTimeout(1800);
  const state = await p.evaluate(() => {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i));
    const row = document.getElementById('ssRow');
    const toast = document.getElementById('vpToast');
    return {
      raw: localStorage.getItem('vp-saved-searches.v1'),
      corrupt: keys.filter(function (k) { return k.indexOf('vp-corrupt-') === 0; }),
      row: row ? (row.textContent || '') : null,
      toast: toast ? (toast.textContent || '') : '',
      damaged: window.__vpDamagedStore10064 ? JSON.stringify(window.__vpDamagedStore10064) : ''
    };
  });
  const problems = [];
  let parsed = null;
  try { parsed = state.raw === null ? null : JSON.parse(state.raw); } catch (e) { parsed = 'unparsable'; }
  if (JSON.stringify(parsed) !== JSON.stringify(SEED)) problems.push('a load did not keep the two saved searches: ' + JSON.stringify(state.raw));
  if (state.corrupt.length) problems.push('the load kept a copy of a store that was not damaged: ' + JSON.stringify(state.corrupt));
  if (/Could not read your saved/.test(state.toast)) problems.push('the app told the person their saved searches were damaged: ' + JSON.stringify(state.toast.trim().slice(0, 160)));
  if (/saved-searches/.test(state.damaged)) problems.push('the damaged-store report named the saved searches: ' + JSON.stringify(state.damaged.slice(0, 200)));
  if (state.row === null) problems.push('the saved-search row is not on the page');
  else {
    if (state.row.indexOf('lo fi study') < 0) problems.push('the row does not show the first saved search: ' + JSON.stringify(state.row.slice(0, 160)));
    if (state.row.indexOf('gujarati bhajan') < 0) problems.push('the row does not show the second saved search: ' + JSON.stringify(state.row.slice(0, 160)));
  }
  if (problems.length) {
    console.error('Round 14597: FAIL - a saved search does not survive a load:\n  ' + problems.join('\n  '));
    process.exit(1);
  }
  console.log('PASS the two saved searches survive a load, with no copy and no damage notice');
  process.exit(0);
}).catch((e) => { console.error('Round 14597: FAIL - ' + (e && e.message || e)); process.exit(1); });
