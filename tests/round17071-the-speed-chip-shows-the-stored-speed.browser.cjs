// Round 17071 (w2): the speed chip shows the speed the store really holds, and the refusal is still said.
//
// Measured on the base at 390x844 with vp-prefs.v1 refusing: tapping 1.5 said the app's refusal sentence (good) but
// marked the 1.5 chip as chosen while the stored speed stayed 1 - so the player showed a pace the device had just
// refused to remember, and the next open came back at 1 with no chip to explain it. savePrefs already puts the stored
// value back on a refusal; every speed writer painted the number it had asked for instead.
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
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, speed: 1 }));
  });
  await boot();
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => {
    const c = document.querySelector('#speedChips button');
    return c && !c.disabled;
  }, null, { timeout: 20000 });
  await p.waitForTimeout(1200);
  const deny = (key) => p.evaluate((k) => {
    if (!window.__origSet17071) window.__origSet17071 = Storage.prototype.setItem;
    window.__denyKey17071 = k;
    Storage.prototype.setItem = function (kk, vv) {
      if (window.__denyKey17071 && kk === window.__denyKey17071) throw new DOMException('quota', 'QuotaExceededError');
      return window.__origSet17071.call(this, kk, vv);
    };
  }, key);
  const read = () => p.evaluate(() => ({
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    active: Array.from(document.querySelectorAll('#speedChips button')).filter((b) => b.classList.contains('active') || b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.value),
    stored: JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').speed
  }));
  const tap = (v) => p.evaluate((val) => {
    const b = document.querySelector('#speedChips button[data-value="' + val + '"]');
    if (b) b.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  }, v);

  await deny('vp-prefs.v1');
  await tap('1.5');
  await p.waitForTimeout(1500);
  const refused = await read();
  assert.match(refused.toast, /Could not save/, 'the refusal is still said: ' + refused.toast);
  assert.equal(refused.stored, 1, 'the store still holds 1: ' + refused.stored);
  assert.deepEqual(refused.active, ['1'], 'and the chip shows the speed the store holds: ' + JSON.stringify(refused.active));

  // with the device accepting again, the chip follows the choice
  await deny(null);
  await tap('1.5');
  await p.waitForTimeout(1500);
  const ok = await read();
  assert.equal(ok.stored, 1.5, 'a stored speed is 1.5: ' + ok.stored);
  assert.deepEqual(ok.active, ['1.5'], 'and the chip follows it: ' + JSON.stringify(ok.active));

  assert.deepEqual(errors, []);
  console.log('ok round17071 - the speed chip shows the stored speed, and a refusal is still said');
}).catch(e => { console.error(e); process.exitCode = 1; });
