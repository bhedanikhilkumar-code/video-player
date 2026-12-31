// Round 10069: a refused playlist says so, and the card does not list one the store does not hold.
//
// With the playlists store refusing every write, Save as playlist on the favourites card returned with no word about the
// refusal at all: the person pressed a chip, nothing was stored, and nothing was said. The card now takes the playlist back
// out of its list and says the refusal in the app's own sentence.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = () => p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], later: [], favs: [{ id: 'vid00000002', title: 'vid two' }], hist: [], playlists: [] }));
  });
  const watch = () => p.evaluate(() => {
    window.__seen = [];
    const t = document.getElementById('vpToast');
    if (t) new MutationObserver(() => { const s = t.textContent.trim(); if (s) window.__seen.push(s.slice(0, 120)); }).observe(t, { childList: true, subtree: true, characterData: true });
    window.__origSet = Storage.prototype.setItem;
  });
  const press = () => p.evaluate(async () => {
    document.getElementById('favPlBtn').click();
    await new Promise(r => setTimeout(r, 900));
    const pl = document.getElementById('plList');
    return { stored: localStorage.getItem('vp-playlists.v1'), seen: window.__seen.slice(-3), plText: pl ? pl.textContent.replace(/\s+/g, ' ').trim().slice(0, 160) : 'missing' };
  });

  // control: the same chip with a healthy store saves, says so, and the card lists it
  await seed();
  await boot();
  await p.waitForTimeout(1400);
  await watch();
  const ok = await press();
  assert.ok(ok.stored && ok.stored.indexOf('Favourites') >= 0, 'the playlist is in the store when the write works: ' + JSON.stringify(ok.stored));
  assert.ok(ok.seen.some((s) => s.indexOf('Saved as playlist') >= 0), 'a saved playlist is announced: ' + JSON.stringify(ok.seen));

  // the same press with the playlists store refusing every write, from an empty playlists store
  await seed();
  await boot();
  await p.waitForTimeout(1400);
  await watch();
  await p.evaluate(() => {
    Storage.prototype.setItem = function (k, v) { if (String(k) === 'vp-playlists.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } return window.__origSet.call(this, k, v); };
  });
  const refused = await press();
  assert.equal(refused.stored, null, 'nothing is stored when the write is refused: ' + JSON.stringify(refused.stored));
  assert.ok(refused.seen.some((s) => s.indexOf('Could not save') >= 0), 'the refusal is said: ' + JSON.stringify(refused.seen));
  assert.ok(refused.seen.every((s) => s.indexOf('Saved as playlist') < 0), 'a refused playlist is not announced as saved: ' + JSON.stringify(refused.seen));
  assert.ok(refused.plText.indexOf('Favourites') < 0, 'the card does not list a playlist the store does not hold: ' + JSON.stringify(refused.plText));

  assert.deepEqual(errors, []);
  console.log('PASS a refused playlist is not listed as saved');
}).catch(e => { console.error(e); process.exitCode = 1; });
