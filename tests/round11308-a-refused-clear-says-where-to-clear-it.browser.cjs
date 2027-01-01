// Round 11308: an entry the app could not clear says where it can still be cleared.
//
// The storage card removes one saved entry at a time and checks the removal before claiming anything. When the removal is
// refused - a browser that blocks storage for the page, or a removeItem that throws - it says "Could not clear that entry -
// it is still stored." and stops. True, and a dead end: the row stays, and nothing says that the entry can still go, from
// the browser's own site-data settings rather than from this page.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid00000001', title: 'vid one' }], later: [], favs: [], hist: [], playlists: [] }));
  });
  await boot();
  await p.waitForTimeout(1500);
  const armed = await p.evaluate(() => {
    window.__seen = [];
    const t = document.getElementById('vpToast');
    if (t) new MutationObserver(() => { const s = t.textContent.trim(); if (s) window.__seen.push(s.slice(0, 180)); }).observe(t, { childList: true, subtree: true, characterData: true });
    // The browser refusing the removal: the state the card's check exists for.
    window.__realRemove = Storage.prototype.removeItem;
    Storage.prototype.removeItem = function () { throw new Error('storage blocked'); };
    const rows = document.getElementById('storageRows298');
    const chip = rows ? rows.querySelector('.row button.chip') : null;
    if (!chip) return 'no row chip';
    chip.click();
    chip.click();
    return 'clicked';
  });
  assert.equal(armed, 'clicked', 'the storage card shows a row with a clear chip: ' + String(armed));
  await p.waitForTimeout(1200);
  const seen = await p.evaluate(() => window.__seen.slice(-4));
  const said = seen.join(' | ');
  assert.ok(seen.some((s) => s.indexOf('Could not clear that entry') >= 0), 'the refusal is said at all: ' + JSON.stringify(seen));
  assert.ok(said.indexOf('browser settings') >= 0, 'the refusal says where the entry can still be cleared: ' + JSON.stringify(seen));
  assert.deepEqual(errors, []);
  console.log('Round 11308: a refused clear says the entry can still go from the browser site data');
}).catch(e => { console.error(e); process.exitCode = 1; });
