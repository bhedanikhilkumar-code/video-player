// Round 9321: a bin Restore whose list write is refused keeps the row instead of losing the video.
//
// The Restore button deleted the bin row and saved that first, then put the video back and saved the list. When the
// list write was refused the first write had already landed, so the video was in neither list: out of Recently removed,
// never in Favourites or Watch later, with the storage warning as the only word. The video goes back first now, and the
// bin row is removed only once the write that holds it has landed, so a refusal leaves the row where the person can
// find it and the second tap still works.
//
// The refusal is injected at the storage boundary for the list's own key. A store filled to the last byte cannot show
// this: the bin row the restore drops is about the same size as the favourite entry it adds, so removing the row frees
// the room the list write needs and the write lands - which is why the failure needs the list write itself refused
// while the bin write is accepted.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-bin.v1', JSON.stringify([{ list: 'favs', item: { id: 'fff00000001', title: 'gone one' }, at: Date.now() }]));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);

  // Refuse writes to one storage key, the way a device that will not take the list write behaves, and stop refusing
  // when the key is null so the same tap can be tried again with room.
  const denyKey = (key) => p.evaluate((k) => {
    if (!window.__origSet9321) window.__origSet9321 = Storage.prototype.setItem;
    window.__denyKey9321 = k;
    Storage.prototype.setItem = function (kk, vv) {
      if (window.__denyKey9321 && kk === window.__denyKey9321) throw new DOMException('quota', 'QuotaExceededError');
      return window.__origSet9321.call(this, kk, vv);
    };
  }, key);
  const state = () => p.evaluate(() => ({
    favs: ((JSON.parse(localStorage.getItem('vp-library.v1') || '{}').favs) || []).map(x => x.id),
    bin: (JSON.parse(localStorage.getItem('vp-bin.v1') || '[]') || []).map(b => b.item.id),
    toast: (document.getElementById('vpToast') || {}).textContent || ''
  }));
  const restore = () => p.evaluate(async () => {
    document.getElementById('binBtn').click();
    await new Promise(r => setTimeout(r, 300));
    const btn = Array.prototype.slice.call(document.querySelectorAll('#binList button')).filter(b => (b.textContent || '').trim() === 'Restore')[0];
    if (!btn) return 'no restore button';
    btn.click();
    await new Promise(r => setTimeout(r, 800));
    return 'clicked';
  });

  await denyKey('vp-library.v1');
  assert.equal(await restore(), 'clicked');
  const refused = await state();
  assert.ok(!refused.favs.includes('fff00000001'), 'a refused restore does not claim the video is in favourites: ' + JSON.stringify(refused.favs));
  assert.ok(refused.bin.includes('fff00000001'), 'and the bin still holds the row, so the video is not lost: ' + JSON.stringify(refused.bin));
  assert.match(refused.toast, /Could not save/, 'the refusal is said out loud: ' + refused.toast);

  // Room again: the same tap moves the video back where it belongs.
  await denyKey(null);
  assert.equal(await restore(), 'clicked');
  const done = await state();
  assert.ok(done.favs.includes('fff00000001'), 'the restore lands in favourites: ' + JSON.stringify(done.favs));
  assert.ok(!done.bin.includes('fff00000001'), 'and the bin row is gone: ' + JSON.stringify(done.bin));

  assert.deepEqual(errors, []);
  console.log('PASS a refused bin restore keeps the row instead of losing the video');
}).catch(e => { console.error(e); process.exitCode = 1; });
