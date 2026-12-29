// Round 12803 (w3-storage): a refused write behind an undo costs the sentence, never all word of the refusal.
//
// The Undo helper withholds its done message when libWriteRefused8851 says the write was refused, and every saver in the
// app warns through storageWarn on its own way out - directly, or through vpSafeSet475, vpMergeSave467, notesSave or
// savePlaylistsInner. So the person always learns the write was refused; what they lose is the particular promise the
// undo would have made ("Queue restored", "Moment restored").
//
// That is a claim about every save path at once, and a claim about every path is the thing that rots first: remove a
// wrapper's warning and the sentence is still withheld while the refusal goes silent, which is a worse state than either
// half alone. This drives one undo with the library store refusing and asserts both halves of the bargain.
//
// Mutation check: delete storageWarn() from saveLibInner's catch and this fails on the second assertion while the first
// still passes - the sentence stays withheld and the refusal becomes silent.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const note = () => p.evaluate(() => {
    const el = document.querySelector('#vpToast .vp-toast-text3391') || document.getElementById('vpToast');
    return el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '';
  });
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'aaaaaaaaaa9', title: 'Queue row' }], favs: [], hist: [], later: [],
    }));
  });
  await boot();
  await p.waitForTimeout(800);

  // The removal goes through while the store works, so the Undo on screen belongs to a write that landed.
  await p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('#queueList .lib-item button'))
      .find((x) => /^Remove/.test(x.getAttribute('aria-label') || ''));
    if (b) b.click();
  });
  await p.waitForTimeout(700);
  const removed = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length);
  assert.equal(removed, 0, 'the row was removed while the store was taking writes');

  // From here the device refuses every library write, and the notes the page shows are recorded from now on.
  await p.evaluate(() => {
    window.__realSet12803 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (String(k) === 'vp-library.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
      return window.__realSet12803.call(this, k, v);
    };
    window.__notes12803 = [];
    const el = document.getElementById('vpToast');
    if (el) new MutationObserver(() => {
      const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (t) window.__notes12803.push(t);
    }).observe(el, { childList: true, subtree: true, characterData: true });
  });
  await p.keyboard.press('Alt+KeyZ');
  await p.waitForTimeout(2200);

  const notes = await p.evaluate(() => window.__notes12803.join(' | '));
  assert.ok(!/Queue restored/.test(notes),
    'the undo withholds its sentence over a refused write: ' + JSON.stringify(notes));
  assert.ok(/Could not save: browser storage is full or blocked/.test(notes),
    'and the refusal still reaches the person: ' + JSON.stringify(notes));
  const back = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length);
  assert.equal(back, 0, 'and the store really did not take the restore: ' + back);
  assert.deepEqual(errors, []);
  console.log('PASS a refused undo withholds its own sentence and the storage warning still speaks: ' + notes.slice(0, 120));
}).catch((e) => { console.error(e); process.exitCode = 1; });
