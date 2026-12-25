// Round 9983 (w18): protection, not a bug report. The library write merges the stored list with this tab's on every
// save, and saveLib's refusal path puts every list back to what the store holds and says one sentence. That is why half
// the chips in this app are honest without a take-back, and it is what a lane converting the merge to a multiset would
// quietly break. Nothing is red today; this guard is red only if someone changes that path without knowing what it
// carries - a library write refused, the queue card still drawing what it drew, the warning on the page, and the stored
// list unchanged.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [], favs: [], later: [], queue: [{ id: 'keptrow1234', title: 'Kept row' }]
    }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);

  const before = await p.evaluate(() => localStorage.getItem('vp-library.v1'));
  const shownBefore = await p.evaluate(() => [...document.querySelectorAll('#queueList .lib-item')].map((r) => r.dataset.vid).join(','));

  // The device refuses the library write, and only that one.
  await p.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-library.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
      return real.call(this, k, v);
    };
  });

  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=refusedwrite1');
  await p.click('#queueBtn');
  await p.waitForTimeout(1200);

  const stored = await p.evaluate(() => localStorage.getItem('vp-library.v1'));
  assert.equal(stored, before, 'a refused library write leaves the stored list exactly as it was');

  const shown = await p.evaluate(() => [...document.querySelectorAll('#queueList .lib-item')].map((r) => r.dataset.vid).join(','));
  assert.equal(shown, shownBefore, 'and the queue card still draws what the store holds, not the row the write refused');

  const said = await p.evaluate(() => (document.querySelector('#vpToast') || {}).textContent || '');
  assert.match(said, /Could not save/i, 'and the page says the write was refused: ' + JSON.stringify(said));

  console.log('PASS a refused library write keeps the card honest (' + JSON.stringify(shown) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });
