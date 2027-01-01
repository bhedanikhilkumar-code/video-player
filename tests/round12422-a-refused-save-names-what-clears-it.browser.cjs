// Round 12422: a save the browser refused names what clears it, not only what it guesses.
//
// "Could not save. Device storage may be full." is the app's answer wherever a write is refused - fifty-four places, from
// Watch later to a note to a playlist - and it names a guess and stops. The person is left with a refusal and a maybe: nothing
// says that freeing space or allowing this site to store is what clears it, and nothing says whether trying again will help.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid00000001', title: 'vid one' }], favs: [], hist: [], later: [], playlists: [] }));
  });
  await boot();
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const o = document.querySelector('#queueList .lib-open'); if (o) o.click(); });
  await p.waitForTimeout(1300);
  const armed = await p.evaluate(() => {
    window.__seen = [];
    const t = document.getElementById('vpToast');
    if (t) new MutationObserver(() => { const s = t.textContent.trim(); if (s) window.__seen.push(s.slice(0, 220)); }).observe(t, { childList: true, subtree: true, characterData: true });
    // The browser refusing the write: the state this sentence exists for.
    window.__realSet = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (String(k).indexOf('vp-library') >= 0) { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } return window.__realSet.call(this, k, v); };
    const b = document.getElementById('laterBtn');
    if (!b) return 'no watch later chip';
    b.click();
    return 'clicked';
  });
  assert.equal(armed, 'clicked', 'the Watch later chip is on the player: ' + String(armed));
  await p.waitForTimeout(1200);
  const seen = await p.evaluate(() => { const t = document.getElementById('vpToast'); return window.__seen.concat(t && t.textContent ? [t.textContent.replace(/\s+/g, ' ').trim().slice(0, 220)] : []); });
  const said = seen.join(' | ');
  assert.ok(said.indexOf('Could not save') >= 0, 'the refusal is said at all: ' + JSON.stringify(seen));
  assert.ok(said.indexOf('free some space') >= 0 || said.indexOf('Free some space') >= 0, 'the refusal names what clears it: ' + JSON.stringify(seen));
  assert.deepEqual(errors, []);
  console.log('Round 12422: a refused save names what clears it, not only a guess');
}).catch(e => { console.error(e); process.exitCode = 1; });
