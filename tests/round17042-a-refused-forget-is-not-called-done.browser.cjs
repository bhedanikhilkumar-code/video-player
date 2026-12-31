// Round 17042 (w2): "Forget the playing video" says nothing it did not do, and a refused forget forgets nothing later.
//
// Measured on the base at 390x844 with vp-marks.v1 refusing: the chip said "Forgot everything about this video" while
// the moments store still held "a moment a person saved", and the next moment save that got through dropped it - so the
// person was told the moments were gone when they were not, and then they went with no sentence at all. The moments and
// the note saves were the two this path never asked; every other store in it already withheld the line on a refusal.
//
// The forget now reads both saves, puts back in memory what the device refused to drop, and says the app's refusal
// instead of the claim. The Undo reads the two saves it makes for the same reason.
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
    localStorage.setItem('vp-notes.v1', JSON.stringify({ dQw4w9WgXcQ: 'a note a person wrote' }));
    localStorage.setItem('vp-marks.v1', JSON.stringify({ dQw4w9WgXcQ: [{ t: 10, name: 'a moment a person saved' }] }));
    localStorage.setItem('vp-lib.v1', JSON.stringify({ hist: [{ id: 'dQw4w9WgXcQ', t: 'A video', at: Date.now() }], favs: [], later: [], pls: [] }));
  });
  await boot();
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => {
    const n = document.getElementById('noteBox');
    return n && !n.disabled;
  }, null, { timeout: 20000 });
  await p.waitForTimeout(1200);
  assert.ok(await p.evaluate(() => !!document.getElementById('forgetVid281')), 'the forget chip is on the page');
  const deny = (key) => p.evaluate((k) => {
    if (!window.__origSet17042) window.__origSet17042 = Storage.prototype.setItem;
    window.__denyKey17042 = k;
    Storage.prototype.setItem = function (kk, vv) {
      if (window.__denyKey17042 && kk === window.__denyKey17042) throw new DOMException('quota', 'QuotaExceededError');
      return window.__origSet17042.call(this, kk, vv);
    };
  }, key);
  const read = () => p.evaluate(() => ({
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').replace(/Undo \(Alt\+Z\)$/, '').trim(),
    marks: localStorage.getItem('vp-marks.v1') || '',
    notes: localStorage.getItem('vp-notes.v1') || '',
    momentShown: /a moment a person saved/.test(document.body.innerText)
  }));
  await p.evaluate(() => { window.vpConfirm = () => Promise.resolve(true); });

  await deny('vp-marks.v1');
  await p.evaluate(() => { const b = document.getElementById('forgetVid281'); if (b) b.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  await p.waitForTimeout(2000);
  const refused = await read();
  assert.doesNotMatch(refused.toast, /Forgot everything/, 'a forget the device refused is not called done: ' + refused.toast);
  assert.match(refused.toast, /Could not save/, 'and the refusal is named: ' + refused.toast);
  assert.match(refused.marks, /a moment a person saved/, 'the moment is still on the device: ' + refused.marks);
  assert.equal(refused.momentShown, true, 'and the moment is still on screen, because nothing was forgotten: ' + JSON.stringify(refused.momentShown));

  // and the refusal must not be carried out by the next save that lands
  await deny(null);
  await p.evaluate(() => {
    const b = document.getElementById('noteBox');
    b.value = '0:40 a new moment line';
    b.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.waitForTimeout(1400);
  await p.evaluate(() => { const b = document.getElementById('noteToMarksBtn'); if (b) b.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  await p.waitForTimeout(1500);
  const later = await read();
  const times = (JSON.parse(later.marks || '{}').dQw4w9WgXcQ || []).map((m) => m.t);
  assert.deepEqual(times, [10, 40], 'the later save keeps the moment the forget did not drop: ' + JSON.stringify(times));

  assert.deepEqual(errors, []);
  console.log('ok round17042 - a forget the device refused is neither called done nor carried out by a later save');
}).catch(e => { console.error(e); process.exitCode = 1; });
