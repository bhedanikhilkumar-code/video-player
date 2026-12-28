// Round 9331: Delete tag does not report a tag the device still has as deleted.
//
// The tags card is one of the stores that hang off the round-467 merge helper, which now returns the value the store
// holds instead of the merged one it failed to write (round 9324). The add path asks it since round 9324; Delete still
// spoke over the refusal - "Tag deleted: alpha" with an Undo over a tag that was still in the device store, and the
// card repainted from memory as though it were gone. The note now appears only when the store no longer holds the tag,
// and the tag stays selected when the write is refused.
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
    if (!window.__origSet9331) window.__origSet9331 = Storage.prototype.setItem;
    window.__denyKey9331 = k;
    Storage.prototype.setItem = function (kk, vv) {
      if (window.__denyKey9331 && kk === window.__denyKey9331) throw new DOMException('quota', 'QuotaExceededError');
      return window.__origSet9331.call(this, kk, vv);
    };
  }, key);
  const deleteTag = () => p.evaluate(async () => {
    const card = document.getElementById('tagsCard');
    card.open = true;
    window.renderLib();
    await new Promise(r => setTimeout(r, 250));
    const chip = Array.prototype.slice.call(document.querySelectorAll('#tgChips .chip')).filter(c => /^alpha/.test((c.textContent || '').trim()))[0];
    if (!chip) return { msg: 'no alpha chip', toast: '', stored: localStorage.getItem('vp-tags.v1') };
    if (chip.getAttribute('aria-pressed') !== 'true') chip.click();
    await new Promise(r => setTimeout(r, 150));
    const del = Array.prototype.slice.call(document.querySelectorAll('#tgAct .chip')).filter(b => (b.textContent || '').trim() === 'Delete tag')[0];
    if (!del) return { msg: 'no delete button', toast: '', stored: localStorage.getItem('vp-tags.v1') };
    del.click();
    await new Promise(r => setTimeout(r, 500));
    return {
      toast: (document.getElementById('vpToast') || {}).textContent || '',
      stored: localStorage.getItem('vp-tags.v1'),
      chips: Array.prototype.slice.call(document.querySelectorAll('#tgChips .chip')).map(c => (c.textContent || '').trim())
    };
  });

  await denyKey('vp-tags.v1');
  const refused = await deleteTag();
  assert.ok(!/Tag deleted/.test(refused.toast), 'a tag the device kept is not reported deleted: ' + JSON.stringify(refused.toast));
  assert.match(refused.stored || '', /alpha/, 'and the device store still has the tag: ' + JSON.stringify(refused.stored));
  assert.ok(refused.chips.some(c => /^alpha/.test(c)), 'and the card still shows it: ' + JSON.stringify(refused.chips));

  // Room again: the same tap deletes it and says so. The page is reloaded first because the app says its storage
  // warning about a second after the refused write, and that late toast would land on top of the delete's own note -
  // a fresh load has no pending warning, so the note below is the delete's.
  await denyKey(null);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  const done = await deleteTag();
  assert.match(done.toast, /Tag deleted: alpha/, 'a delete that landed is announced: ' + JSON.stringify(done.toast));
  assert.ok(!/alpha/.test(done.stored || ''), 'and the device store no longer has the tag: ' + JSON.stringify(done.stored));

  assert.deepEqual(errors, []);
  console.log('PASS a tag the device kept is not reported deleted');
}).catch(e => { console.error(e); process.exitCode = 1; });
