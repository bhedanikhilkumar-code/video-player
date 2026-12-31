// Round 17026 (w2): a moment addition the device refused is not shown as saved, and does not land on a later save.
//
// Measured on the base (390x844, vp-marks.v1 refusing): the note -> moments press on a note holding "0:10 first moment
// line" and "0:20 second moment line" said the app's refusal sentence and wrote nothing, but the moments list already
// showed both, and the next press that did get through stored all three - the two the toast had called failures included -
// under the words "2 skipped: already in the list". Two sentences about one write, both wrong.
//
// The press now keeps a copy of the moments before it adds anything, puts it back when the store refuses, and repaints,
// so the list, the store and the sentence all say the same thing.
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
    localStorage.setItem('vp-notes.v1', JSON.stringify({ dQw4w9WgXcQ: '0:10 first moment line\n0:20 second moment line' }));
  });
  await boot();
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => {
    const n = document.getElementById('noteBox'), b = document.getElementById('noteToMarksBtn');
    return n && b && !n.disabled && !b.disabled;
  }, null, { timeout: 20000 });
  await p.waitForTimeout(1200);
  const deny = (key) => p.evaluate((k) => {
    if (!window.__origSet17026) window.__origSet17026 = Storage.prototype.setItem;
    window.__denyKey17026 = k;
    Storage.prototype.setItem = function (kk, vv) {
      if (window.__denyKey17026 && kk === window.__denyKey17026) throw new DOMException('quota', 'QuotaExceededError');
      return window.__origSet17026.call(this, kk, vv);
    };
  }, key);
  const read = () => p.evaluate(() => ({
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').replace(/Undo \(Alt\+Z\)$/, '').trim(),
    marks: localStorage.getItem('vp-marks.v1') || '',
    shown: /first moment line/.test(document.body.innerText)
  }));

  await deny('vp-marks.v1');
  await p.click('#noteToMarksBtn');
  await p.waitForTimeout(1500);
  const refused = await read();
  assert.match(refused.toast, /Could not save/, 'the refusal is named: ' + refused.toast);
  assert.equal(refused.marks, '', 'the refused moments are not in the store: ' + refused.marks);
  assert.equal(refused.shown, false, 'and the moments list does not show a moment the device refused: ' + JSON.stringify(refused.shown));

  await deny(null);
  await p.evaluate(() => {
    const b = document.getElementById('noteBox');
    b.value = '0:10 first moment line\n0:20 second moment line\n0:30 third moment line';
    b.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.waitForTimeout(1400);
  await p.click('#noteToMarksBtn');
  await p.waitForTimeout(1500);
  const later = await read();
  const stored = JSON.parse(later.marks || '{}');
  const times = (stored.dQw4w9WgXcQ || []).map((m) => m.t);
  // the note still names all three times, so a press that lands stores all three - the refused addition was not
  // remembered as done, so it is added now rather than counted as already there
  assert.deepEqual(times, [10, 20, 30], 'the later save stores the times the note names: ' + JSON.stringify(times));
  assert.match(later.toast, /Moments added from the note: 3/, 'and counts all three as added: ' + later.toast);
  assert.doesNotMatch(later.toast, /already in the list/, 'not the refused moments as already there: ' + later.toast);

  assert.deepEqual(errors, []);
  console.log('ok round17026 - a refused moment addition is neither shown as saved nor stored by a later save');
}).catch(e => { console.error(e); process.exitCode = 1; });
