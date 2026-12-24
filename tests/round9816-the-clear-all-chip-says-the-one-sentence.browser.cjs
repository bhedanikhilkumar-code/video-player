// Round 9816: the Clear-all chip names a refused write in the same words as the rest of the app.
//
// Round 9445 settled one refusal sentence for the whole app - "Could not save: browser storage is full or blocked. Your
// latest changes may be lost - export a backup." - because the same failure read two ways depending on which store
// refused. The Clear-all chip in the Note card kept the older, shorter sentence ("Could not save. Device storage may be
// full."), so inside one card a refused save and a refused clear spoke differently, and only the short one leaves out
// what to do next.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ fff00000001: 'first note', fff00000002: 'second note' }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);

  const denyKey = (key) => p.evaluate((k) => {
    if (!window.__origSet9816) window.__origSet9816 = Storage.prototype.setItem;
    window.__denyKey9816 = k;
    Storage.prototype.setItem = function (kk, vv) {
      if (window.__denyKey9816 && kk === window.__denyKey9816) throw new DOMException('quota', 'QuotaExceededError');
      return window.__origSet9816.call(this, kk, vv);
    };
  }, key);
  const toast = () => p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || '')
    .replace(/\s+/g, ' ').replace(/Undo \(Alt\+Z\)$/, '').trim());

  await denyKey('vp-notes.v1');
  await p.evaluate(() => document.getElementById('notesClearAllBtn').click());
  await p.waitForTimeout(1200);
  const said = await toast();
  assert.match(said, /Could not save: browser storage is full or blocked/, 'the refusal names the cause and the remedy, '
    + 'in the app\'s one sentence: ' + JSON.stringify(said));
  assert.doesNotMatch(said, /Device storage may be full/, 'and not in the older short sentence: ' + JSON.stringify(said));

  assert.deepEqual(errors, []);
  console.log('PASS the Clear-all chip says the app\'s one refusal sentence');
}).catch(e => { console.error(e); process.exitCode = 1; });
