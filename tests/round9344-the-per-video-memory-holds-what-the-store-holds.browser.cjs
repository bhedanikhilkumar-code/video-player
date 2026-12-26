// Round 9344: the per-video memory holds what the store holds, and the cap notice asks its write.
//
// vp-vmem.v1 is the per-video memory: speed, volume, captions, marks. It has its own merge writer (round 466), and
// that writer kept the merged value in memory whatever the device did - so a refused write left the app remembering
// settings the device had not kept, and the "Remembered for this video" line listed them until the next open lost
// them without a word. Its 60-video cap notice had the same shape: it said which video was forgotten before the write
// that forgot it was known to have landed. The writer now answers, the memory takes the store's value on a refusal,
// and the notice waits for the write.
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
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, volume: 50 }));
  });
  await boot();
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForTimeout(2500);
  await p.evaluate(() => { if (!document.getElementById('pvVolBtn').classList.contains('active')) document.getElementById('pvVolBtn').click(); });

  const denyKey = (key) => p.evaluate((k) => {
    if (!window.__origSet9344) window.__origSet9344 = Storage.prototype.setItem;
    window.__denyKey9344 = k;
    Storage.prototype.setItem = function (kk, vv) {
      if (window.__denyKey9344 && kk === window.__denyKey9344) throw new DOMException('quota', 'QuotaExceededError');
      return window.__origSet9344.call(this, kk, vv);
    };
  }, key);
  // The note repaints from the chip, so the test reads it after a toggle back to the same state.
  const setVolume = (v) => p.evaluate(async (val) => {
    const vol = document.getElementById('vol');
    vol.value = String(val);
    vol.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise(r => setTimeout(r, 400));
    const btn = document.getElementById('pvVolBtn');
    btn.click(); await new Promise(r => setTimeout(r, 150)); btn.click();
    await new Promise(r => setTimeout(r, 300));
    return {
      note: (document.getElementById('vmemNote') || {}).textContent || '',
      stored: localStorage.getItem('vp-vmem.v1') || ''
    };
  }, v);

  await denyKey('vp-vmem.v1');
  const refused = await setVolume(37);
  assert.ok(!/vol 37/.test(refused.note), 'a volume the device refused is not called remembered: ' + JSON.stringify(refused.note));
  assert.ok(!/vol 37/.test(refused.stored), 'and the device store has no such volume: ' + JSON.stringify(refused.stored));

  // Room again: the same change is remembered and said.
  await denyKey(null);
  const done = await setVolume(63);
  assert.match(done.note, /vol 63/, 'a volume that landed is remembered: ' + JSON.stringify(done.note));
  assert.match(done.stored, /"vol":63/, 'and the device store has it: ' + JSON.stringify(done.stored));

  assert.deepEqual(errors, []);
  console.log('PASS the per-video memory holds what the store holds');
}).catch(e => { console.error(e); process.exitCode = 1; });
