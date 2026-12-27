// Round 9333: a tag rename the device refused is not announced.
//
// Rename tag asks for the new name in the app's own dialog, then renames every video that carries the old one and
// says "Tag renamed: alpha -> beta" with an Undo. The store is one of those that hang off the round-467 merge helper,
// which returns the value the store holds instead of the merged one it failed to write (round 9324) - so a refused
// write left the sentence and its Undo over a rename the device never took, while the card repainted from memory as
// though it had. The note now appears only when the store holds the new name, and the old tag stays selected.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [{ id: 'fffffffffff', title: 'Tag me', dur: 600 }], later: [], hist: [] }));
    localStorage.setItem('vp-tags.v1', JSON.stringify({ fffffffffff: ['alpha'] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);

  const denyKey = (key) => p.evaluate((k) => {
    if (!window.__origSet9333) window.__origSet9333 = Storage.prototype.setItem;
    window.__denyKey9333 = k;
    Storage.prototype.setItem = function (kk, vv) {
      if (window.__denyKey9333 && kk === window.__denyKey9333) throw new DOMException('quota', 'QuotaExceededError');
      return window.__origSet9333.call(this, kk, vv);
    };
  }, key);
  const rename = (from, to) => p.evaluate(async (args) => {
    const card = document.getElementById('tagsCard');
    card.open = true;
    window.renderLib();
    await new Promise(r => setTimeout(r, 250));
    const chip = Array.prototype.slice.call(document.querySelectorAll('#tgChips .chip')).filter(c => new RegExp('^' + args.from).test((c.textContent || '').trim()))[0];
    if (!chip) return { msg: 'no ' + args.from + ' chip', toast: '', stored: localStorage.getItem('vp-tags.v1'), chips: [] };
    if (chip.getAttribute('aria-pressed') !== 'true') chip.click();
    await new Promise(r => setTimeout(r, 150));
    const open = Array.prototype.slice.call(document.querySelectorAll('#tgAct .chip')).filter(b => (b.textContent || '').trim() === 'Rename tag')[0];
    if (!open) return { msg: 'no rename button', toast: '', stored: localStorage.getItem('vp-tags.v1'), chips: [] };
    open.click();
    await new Promise(r => setTimeout(r, 250));
    const input = document.querySelector('#vpAskBg input.vp-ask-in');
    if (!input) return { msg: 'no dialog input', toast: '', stored: localStorage.getItem('vp-tags.v1'), chips: [] };
    input.value = args.to;
    const ok = Array.prototype.slice.call(document.querySelectorAll('#vpAskBg button')).filter(b => (b.textContent || '').trim() === 'Rename tag')[0];
    if (!ok) return { msg: 'no dialog ok', toast: '', stored: localStorage.getItem('vp-tags.v1'), chips: [] };
    ok.click();
    await new Promise(r => setTimeout(r, 700));
    return {
      toast: (document.getElementById('vpToast') || {}).textContent || '',
      stored: localStorage.getItem('vp-tags.v1'),
      chips: Array.prototype.slice.call(document.querySelectorAll('#tgChips .chip')).map(c => (c.textContent || '').trim())
    };
  }, { from, to });

  await denyKey('vp-tags.v1');
  const refused = await rename('alpha', 'beta');
  assert.ok(!/Tag renamed|Tags merged/.test(refused.toast), 'a rename the device refused is not announced: ' + JSON.stringify(refused.toast));
  assert.ok(!/beta/.test(refused.stored || ''), 'and the device store has no such tag: ' + JSON.stringify(refused.stored));
  assert.ok(/alpha/.test(refused.stored || ''), 'and it still has the old name: ' + JSON.stringify(refused.stored));

  // Room again: the same rename lands and says so. A fresh load first, so the queued storage warning cannot land on
  // top of the note this half is about.
  await denyKey(null);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  const done = await rename('alpha', 'beta');
  assert.match(done.toast, /Tag renamed: alpha/, 'a rename that landed is announced: ' + JSON.stringify(done.toast));
  assert.match(done.stored || '', /beta/, 'and the device store has the new name: ' + JSON.stringify(done.stored));

  assert.deepEqual(errors, []);
  console.log('PASS a tag rename the device refused is not announced');
}).catch(e => { console.error(e); process.exitCode = 1; });
