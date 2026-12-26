// Round 12446: the two state claims on the storage-refusal path are pinned.
//
// Survey (this round's note): the app asserts a state in 65 sentences; 26 are informational, 39 follow an action, 27 of
// those are named by a test. Twelve are not named - and named is not the same as proved, because round349 already drives
// the collection editor's cancel and asserts the saved collection is untouched without ever quoting the sentence.
//
// Two claims have neither: a refused save in the recall card and a repaired saved session. Both sit on the storage-refusal
// path, where a later change can break the claim silently - the sentence would still read true while the text or the queue
// was gone. This file pins the first. Each check is red if the claim breaks, which is the only reason to hold a sentence
// that is already true.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.addInitScript(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (String(k).indexOf('vp-recall.v1') === 0) throw new DOMException('quota', 'QuotaExceededError');
      return real.call(this, k, v);
    };
  });
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForTimeout(900);
  const typed = await p.evaluate(() => {
    const q = document.getElementById('rcQ261'), a = document.getElementById('rcA261'), f = document.getElementById('rcForm261');
    if (!q || !a || !f) return 'no recall form';
    q.value = 'What is the capital of France?';
    a.value = 'Paris';
    q.dispatchEvent(new Event('input', { bubbles: true }));
    a.dispatchEvent(new Event('input', { bubbles: true }));
    f.requestSubmit();
    return 'submitted';
  });
  assert.equal(typed, 'submitted', 'the recall card form is on the page: ' + String(typed));
  await p.waitForTimeout(700);
  const said = await p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? t.textContent.trim() : ''; });
  assert.match(said, /Not saved\. Your text is still here\./, 'a refused save says the text is still here: ' + JSON.stringify(said));
  const kept = await p.evaluate(() => ({
    q: document.getElementById('rcQ261').value,
    a: document.getElementById('rcA261').value,
    stored: localStorage.getItem('vp-recall.v1')
  }));
  assert.equal(kept.q, 'What is the capital of France?', 'the question is still in the field after the refusal');
  assert.equal(kept.a, 'Paris', 'the answer is still in the field after the refusal');
  assert.equal(kept.stored, null, 'nothing was written to the store the save refused');
  assert.deepEqual(errors, []);
  console.log('Round 12446: a refused recall save keeps the typed text and says so');
}).catch(e => { console.error(e); process.exitCode = 1; });
