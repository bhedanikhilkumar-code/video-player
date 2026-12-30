// Round 9330: a review the device refused is not announced.
//
// The review card is one of the stores that hang off the round-467 merge helper, which now returns the value the store
// holds instead of the merged one it failed to write (round 9324). This card still spoke over the refusal: "Added for
// review. First review tomorrow." over a row the device never took, and "Review series finished." over a series that
// was still there. Both sentences ask the store now, so they only say what happened.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [{ id: 'fffffffffff', title: 'Review me', dur: 600 }], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);

  const denyKey = (key) => p.evaluate((k) => {
    if (!window.__origSet9330) window.__origSet9330 = Storage.prototype.setItem;
    window.__denyKey9330 = k;
    Storage.prototype.setItem = function (kk, vv) {
      if (window.__denyKey9330 && kk === window.__denyKey9330) throw new DOMException('quota', 'QuotaExceededError');
      return window.__origSet9330.call(this, kk, vv);
    };
  }, key);
  const addForReview = () => p.evaluate(async () => {
    const card = document.getElementById('reviewCard');
    card.open = true;
    window.renderLib();
    await new Promise(r => setTimeout(r, 250));
    const sel = document.getElementById('rvPick');
    const opt = Array.prototype.slice.call(sel.options).filter(o => o.value)[0];
    if (!opt) return { msg: 'no video to pick', stored: localStorage.getItem('vp-review.v1') };
    sel.value = opt.value;
    document.getElementById('rvAdd').click();
    await new Promise(r => setTimeout(r, 500));
    return { msg: (document.getElementById('rvMsg') || {}).textContent || '', stored: localStorage.getItem('vp-review.v1') };
  });

  await denyKey('vp-review.v1');
  const refused = await addForReview();
  assert.ok(!/Added for review/.test(refused.msg), 'a review the device refused is not announced: ' + JSON.stringify(refused.msg));
  assert.ok(!/fffffffffff/.test(refused.stored || ''), 'and the device store has no such row: ' + JSON.stringify(refused.stored));

  // Room again: the same tap adds it and says so.
  await denyKey(null);
  const done = await addForReview();
  assert.match(done.msg, /Added for review/, 'a review that landed is announced: ' + JSON.stringify(done.msg));
  assert.match(done.stored || '', /fffffffffff/, 'and it is in the device store: ' + JSON.stringify(done.stored));

  assert.deepEqual(errors, []);
  console.log('PASS a review the device refused is not announced');
}).catch(e => { console.error(e); process.exitCode = 1; });
