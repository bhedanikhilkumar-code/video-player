// Round 17072 (w2): the quality chip shows the quality the store holds, not the one it asked for.
//
// Part one of the preference family, second half (player prefs: speed was 17071; this is quality; captions already read
// their store back since 9336 and 11005). The chip handler sent the quality to the player, marked the chip and only then
// saved prefs - so on a device that refused the write the chip and the sentence named a quality the store never took.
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
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, quality: 'auto' }));
  });
  await boot();
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => {
    const c = document.querySelector('#qualityChips button');
    return c && !c.disabled;
  }, null, { timeout: 20000 });
  await p.waitForTimeout(1200);
  const deny = (key) => p.evaluate((k) => {
    if (!window.__origSet17072) window.__origSet17072 = Storage.prototype.setItem;
    window.__denyKey17072 = k;
    Storage.prototype.setItem = function (kk, vv) {
      if (window.__denyKey17072 && kk === window.__denyKey17072) throw new DOMException('quota', 'QuotaExceededError');
      return window.__origSet17072.call(this, kk, vv);
    };
  }, key);
  const read = () => p.evaluate(() => ({
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    active: Array.from(document.querySelectorAll('#qualityChips button')).filter((b) => b.classList.contains('active') || b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.value),
    stored: JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').quality
  }));
  const tap = (v) => p.evaluate((val) => {
    const b = document.querySelector('#qualityChips button[data-value="' + val + '"]');
    if (b) b.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    return !!b;
  }, v);

  await deny('vp-prefs.v1');
  assert.equal(await tap('large'), true, 'the quality chip is on the page');
  await p.waitForTimeout(1500);
  const refused = await read();
  assert.match(refused.toast, /Could not save/, 'the refusal is still said: ' + refused.toast);
  assert.equal(refused.stored, 'auto', 'the store still holds auto: ' + refused.stored);
  assert.deepEqual(refused.active, ['auto'], 'and the chip shows the quality the store holds: ' + JSON.stringify(refused.active));

  await deny(null);
  await tap('large');
  await p.waitForTimeout(1500);
  const ok = await read();
  assert.equal(ok.stored, 'large', 'a stored quality is large: ' + ok.stored);
  assert.deepEqual(ok.active, ['large'], 'and the chip follows it: ' + JSON.stringify(ok.active));

  assert.deepEqual(errors, []);
  console.log('ok round17072 - the quality chip shows the stored quality, and a refusal is still said');
}).catch(e => { console.error(e); process.exitCode = 1; });
