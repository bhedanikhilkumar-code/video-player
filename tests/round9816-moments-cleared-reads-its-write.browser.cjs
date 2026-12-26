// Round 9816: "Moments cleared" is said only when the device took the clear.
//
// The Clear moments chip deletes this video's moments, saves, and then says "Moments cleared (n)" with an Undo without
// reading what the save answered. marksSave() has reported a refused write since round 7427 and every moment writer
// uses that answer - this one did not, so on a device that refused the write the moment list emptied on screen, the
// store kept the moments, and the next reload brought them back under a note that said they were cleared. Round 9813
// gave the Note card's Clear the same reading; this is the moment list's.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await c.route('**youtube-nocookie.com/embed/**', route => route.fulfill({
    status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){'
      + 'parent.postMessage(JSON.stringify({event:"onReady"}),"*");'
      + 'parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");'
      + 'if(++n>=6)clearInterval(t);},300);</script>'
  }));
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-marks.v1', JSON.stringify({ dQw4w9WgXcQ: [{ t: 12, name: 'first moment' }, { t: 40, name: 'second moment' }] }));
  });
  await boot();
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => { const b = document.getElementById('markClearBtn'); return b && !b.disabled; }, null, { timeout: 20000 });
  await p.waitForTimeout(1200);

  const denyKey = (key) => p.evaluate((k) => {
    if (!window.__origSet9816) window.__origSet9816 = Storage.prototype.setItem;
    window.__denyKey9816 = k;
    Storage.prototype.setItem = function (kk, vv) {
      if (window.__denyKey9816 && kk === window.__denyKey9816) throw new DOMException('quota', 'QuotaExceededError');
      return window.__origSet9816.call(this, kk, vv);
    };
  }, key);
  const read = () => p.evaluate(() => ({
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').replace(/Undo \(Alt\+Z\)$/, '').trim(),
    undoOffered: !!document.querySelector('#vpToast .vp-undo'),
    marks: localStorage.getItem('vp-marks.v1') || '',
    rows: document.querySelectorAll('#markList > *').length,
  }));

  await denyKey('vp-marks.v1');
  await p.click('#markClearBtn');
  await p.waitForTimeout(1200);
  const refused = await read();
  assert.doesNotMatch(refused.toast, /Moments cleared/, 'a refused clear is not called cleared: ' + refused.toast);
  assert.match(refused.toast, /Could not save/, 'and the refusal is named: ' + refused.toast);
  assert.match(refused.marks, /first moment/, 'the store still has the moments: ' + refused.marks);
  assert.ok(refused.rows >= 1, 'and they are still on screen: ' + refused.rows + ' rows');
  assert.equal(refused.undoOffered, false, 'no Undo for a clear that did not happen');

  await denyKey(null);
  await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) t.classList.remove('show'); });
  await p.click('#markClearBtn');
  await p.waitForTimeout(900);
  const done = await read();
  assert.match(done.toast, /Moments cleared \(2\)/, 'a clear that landed is announced: ' + done.toast);
  assert.equal(done.marks, '{}', 'and the store is empty: ' + done.marks);

  assert.deepEqual(errors, []);
  console.log('PASS the moment list claims a clear only when the device took it');
}).catch(e => { console.error(e); process.exitCode = 1; });
