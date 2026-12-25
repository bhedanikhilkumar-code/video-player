// Round 9315: the Recently removed bin speaks only when its own write landed.
//
// Emptying the bin writes it away and the Undo writes it back, and neither checked the write - the shape round 8245
// fixed on the downloads list. On a device that refuses the write, the note said "Bin emptied" (or "Bin restored")
// while storage still held the rows, so the next reload disagreed with the note. Now each speaks only once its write
// is known to have landed, and a refusal puts the app's one storage warning in front of the person instead.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const rows = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-bin.v1') || '[]').length);
  const seed = () => p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-bin.v1', JSON.stringify([
      { list: 'favs', item: { id: 'aaaaaaaaaaa', title: 'one' }, at: Date.now() },
      { list: 'later', item: { id: 'bbbbbbbbbbb', title: 'two' }, at: Date.now() - 1000 }
    ]));
  });
  const refuse = on => p.evaluate(flag => {
    if (!window.__setBin) { window.__setBin = Storage.prototype.setItem; }
    Storage.prototype.setItem = flag
      ? function (k, v) { if (k === 'vp-bin.v1') throw new DOMException('QuotaExceededError'); return window.__setBin.call(this, k, v); }
      : window.__setBin;
  }, on);
  const watchToasts = () => p.evaluate(() => {
    window.__toasts = [];
    var grab = function () { var el = document.getElementById('vpToast'); var x = el ? el.textContent : ''; if (x && window.__toasts.indexOf(x) < 0) window.__toasts.push(x); };
    new MutationObserver(grab).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
  const toasts = () => p.evaluate(() => window.__toasts || []);
  const openBin = async () => {
    await p.evaluate(() => document.getElementById('binBtn').click());
    await p.waitForTimeout(400);
  };

  await seed();
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await openBin();
  assert.equal(await rows(), 2, 'the bin holds two rows');

  // A refused write: the bin is not gone from storage, so the note must not claim it was emptied.
  await refuse(true);
  await watchToasts();
  await p.evaluate(() => document.getElementById('binEmpty').click());
  await p.waitForTimeout(1500);
  const refused = await toasts();
  assert.ok(!refused.some(x => /Bin emptied/.test(x)), 'a refused empty never claims the bin was emptied: ' + JSON.stringify(refused));
  assert.ok(refused.some(x => /Could not save/.test(x)), 'the storage warning speaks instead: ' + JSON.stringify(refused));
  assert.equal(await rows(), 2, 'and the bin is still stored: ' + await rows());

  // With the write allowed the note appears, and the Undo that follows is checked the same way.
  await refuse(false);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await openBin();
  await watchToasts();
  await p.evaluate(() => document.getElementById('binEmpty').click());
  await p.waitForTimeout(800);
  assert.ok((await toasts()).some(x => /Bin emptied/.test(x)), 'a landed empty says so: ' + JSON.stringify(await toasts()));
  assert.equal(await rows(), 0, 'and the bin is gone from storage');

  await refuse(true);
  await watchToasts();
  await p.locator('#vpToast .vp-undo').click();
  await p.waitForTimeout(1500);
  const undoNotes = await toasts();
  assert.ok(!undoNotes.some(x => /Bin restored/.test(x)), 'a refused undo never claims the bin came back: ' + JSON.stringify(undoNotes));
  assert.ok(undoNotes.some(x => /Could not save/.test(x)), 'the storage warning speaks instead: ' + JSON.stringify(undoNotes));

  console.log('PASS the bin claims an empty or a restore only when its own write landed');
}).catch(error => { console.error(error); process.exitCode = 1; });
