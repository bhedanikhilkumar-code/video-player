// Round 17050 (w2): "Split into parts" says the part markers were added only when the device took them.
//
// Measured on the base at 390x844 with vp-marks.v1 refusing: pressing 3 said "Added 2 part markers - press Alt+Z to undo"
// over a store that held nothing, showed the two markers in the moments list, and offered an Undo for markers that were
// never saved (the Undo itself answered with the app's refusal sentence). The note -> moments press learned this in 17026;
// this control next to it still called the save and dropped its answer.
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
    localStorage.setItem('vp-notes.v1', JSON.stringify({ dQw4w9WgXcQ: '0:10 a note moment' }));
  });
  await boot();
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => {
    const b = document.querySelector('#splitRow281 button[data-n="3"]');
    return b && !b.disabled;
  }, null, { timeout: 20000 });
  await p.waitForTimeout(1500);
  const deny = (key) => p.evaluate((k) => {
    if (!window.__origSet17050) window.__origSet17050 = Storage.prototype.setItem;
    window.__denyKey17050 = k;
    Storage.prototype.setItem = function (kk, vv) {
      if (window.__denyKey17050 && kk === window.__denyKey17050) throw new DOMException('quota', 'QuotaExceededError');
      return window.__origSet17050.call(this, kk, vv);
    };
  }, key);
  const read = () => p.evaluate(() => ({
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').replace(/Undo \(Alt\+Z\)$/, '').trim(),
    marks: localStorage.getItem('vp-marks.v1') || '',
    partShown: /Part 2/.test(document.body.innerText)
  }));
  const press = () => p.evaluate(() => {
    const b = document.querySelector('#splitRow281 button[data-n="3"]');
    if (b) b.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });

  await deny('vp-marks.v1');
  await press();
  await p.waitForTimeout(1600);
  const refused = await read();
  assert.doesNotMatch(refused.toast, /part markers/, 'a refused split is not called added: ' + refused.toast);
  assert.match(refused.toast, /Could not save/, 'and the refusal is named: ' + refused.toast);
  assert.equal(refused.marks, '', 'nothing reached the store: ' + refused.marks);
  assert.equal(refused.partShown, false, 'and the list does not show part markers the device refused: ' + JSON.stringify(refused.partShown));

  await deny(null);
  await press();
  await p.waitForTimeout(1600);
  const done = await read();
  assert.match(done.toast, /Added 2 part markers/, 'a split that landed is announced: ' + done.toast);
  const times = (JSON.parse(done.marks || '{}').dQw4w9WgXcQ || []).map((m) => m.t);
  assert.deepEqual(times, [33, 67], 'and the markers are on the device: ' + JSON.stringify(times));

  assert.deepEqual(errors, []);
  console.log('ok round17050 - the split press claims part markers only when the device took them');
}).catch(e => { console.error(e); process.exitCode = 1; });
