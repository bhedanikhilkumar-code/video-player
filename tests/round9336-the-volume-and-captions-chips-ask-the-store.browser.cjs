// Round 9336: the channel volume and channel captions chips ask the store before they speak.
//
// Same shape as rounds 9334 and 9335, for the two chips that were left: each hangs off the round-467 merge helper,
// which returns the value the store holds instead of the merged one it failed to write, so a refused write already
// put the chip back to what the device has - but "Volume 42% remembered for X.", "Channel volume forgotten for X.",
// "Captions on remembered for X." and "Channel captions forgotten for X." all spoke over a write that never landed.
// Both directions of both chips ask the store now.
//
// The assertions read a record of every toast text, not the toast on screen: the app's storage warning holds that
// line for six seconds and a normal note does not replace it, so reading the screen proves nothing here.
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
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, volume: 42, cc: true }));
  });
  await boot();
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForTimeout(2500);
  await p.evaluate(() => { document.getElementById('infoChannel').textContent = 'Test Channel'; });
  await p.evaluate(() => {
    window.__toasts9336 = [];
    (function poll() {
      const t = document.getElementById('vpToast');
      const s = t && (t.querySelector('.vp-toast-text3391') || t);
      const x = s ? s.textContent : '';
      if (x && window.__toasts9336[window.__toasts9336.length - 1] !== x) window.__toasts9336.push(x);
      setTimeout(poll, 100);
    })();
  });

  const denyKey = (key) => p.evaluate((k) => {
    if (!window.__origSet9336) window.__origSet9336 = Storage.prototype.setItem;
    window.__denyKey9336 = k;
    Storage.prototype.setItem = function (kk, vv) {
      if (window.__denyKey9336 && kk === window.__denyKey9336) throw new DOMException('quota', 'QuotaExceededError');
      return window.__origSet9336.call(this, kk, vv);
    };
  }, key);
  const tap = (sel, key) => p.evaluate(async (a) => {
    const el = document.querySelector(a.sel);
    if (!el) return { missing: a.sel };
    el.click();
    await new Promise(r => setTimeout(r, 1500));
    return { chip: el.textContent, stored: localStorage.getItem(a.key) };
  }, { sel, key });
  // A mark, not a wipe: clearing the record would let the next poll re-record whatever toast is still on screen, and
  // the app's storage warning outlives the tap that caused it.
  const mark = () => p.evaluate(() => { window.__toasts9336.mark = window.__toasts9336.length; });
  const said = (re) => p.evaluate((src) => window.__toasts9336.slice(window.__toasts9336.mark || 0).filter(t => new RegExp(src).test(t)), re.source);

  // Volume, refused.
  await denyKey('vp-chanvol.v1');
  const volRefused = await tap('#chVolBtn', 'vp-chanvol.v1');
  const volSaid = await said(/remembered for/);
  assert.equal(volSaid.length, 0, 'a volume the device refused is never called remembered: ' + JSON.stringify(volSaid));
  assert.match(volRefused.chip, /off/, 'and the chip says it is off: ' + JSON.stringify(volRefused.chip));
  assert.ok(!/Test Channel/.test(volRefused.stored || ''), 'and the device store has no such channel: ' + JSON.stringify(volRefused.stored));

  // Volume, allowed. The warning holds the toast line for six seconds, so this waits it out.
  await denyKey(null);
  await p.waitForTimeout(7000);
  await mark();
  const volDone = await tap('#chVolBtn', 'vp-chanvol.v1');
  const volDoneSaid = await said(/Volume 42% remembered for Test Channel/);
  assert.equal(volDoneSaid.length, 1, 'a volume that landed is announced once: ' + JSON.stringify(volDoneSaid));
  assert.match(volDone.chip, /42%/, 'and the chip shows it: ' + JSON.stringify(volDone.chip));

  // Captions, refused.
  await denyKey('vp-chancc.v1');
  await mark();
  const ccRefused = await tap('#ccChanBtn', 'vp-chancc.v1');
  const ccSaid = await said(/remembered for/);
  assert.equal(ccSaid.length, 0, 'captions the device refused are never called remembered: ' + JSON.stringify(ccSaid));
  assert.match(ccRefused.chip, /off/, 'and the chip says it is off: ' + JSON.stringify(ccRefused.chip));
  assert.ok(!/Test Channel/.test(ccRefused.stored || ''), 'and the device store has no such channel: ' + JSON.stringify(ccRefused.stored));

  // Captions, allowed.
  await denyKey(null);
  await p.waitForTimeout(7000);
  await mark();
  const ccDone = await tap('#ccChanBtn', 'vp-chancc.v1');
  const ccDoneSaid = await said(/Captions .* remembered for Test Channel/);
  assert.equal(ccDoneSaid.length, 1, 'captions that landed are announced once: ' + JSON.stringify(ccDoneSaid));
  assert.match(ccDone.stored, /Test Channel/, 'and the device store has them: ' + JSON.stringify(ccDone.stored));

  assert.deepEqual(errors, []);
  console.log('PASS the volume and captions chips ask the store before they speak');
}).catch(e => { console.error(e); process.exitCode = 1; });
