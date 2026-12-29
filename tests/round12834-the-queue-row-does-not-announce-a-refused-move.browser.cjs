// Round 12834 (queue lane): the queue row's Move up/down chips and its drag reorder announced a move the store had refused.
// The store here is SIMULATED as refusing - setItem throws for the library key, which is how a blocked store, private mode or a
// revoked one behaves - and the guard reads the store itself as well as the DOM, so it can tell a refused write from a repaint
// that did not show one. The grip's listeners are on the grip, so the drag dispatches its pointer events there.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [
      { id: 'aaaaaaaaaaa', title: 'One' }, { id: 'bbbbbbbbbbb', title: 'Two' }, { id: 'ccccccccccc', title: 'Three' }],
      favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const storeOrder = () => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map(x => x.title); } catch (e) { return ['unreadable']; } });
  const domOrder = () => p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('#queueList .lib-open')).map(x => (x.textContent || '').trim().slice(0, 8)));
  const msg = () => p.evaluate(() => { const m = document.getElementById('queueModeMsg'); return m ? (m.textContent || '').trim() : ''; });
  await p.evaluate(() => {
    const rows = Array.prototype.slice.call(document.querySelectorAll('#queueList li'));
    const grip = rows[0] && rows[0].querySelector('[aria-label^="Drag to reorder"]');
    if (!grip) return;
    const a = grip.getBoundingClientRect(), r2 = rows[1].getBoundingClientRect(), r3 = rows[2] && rows[2].getBoundingClientRect();
    const y0 = a.top + a.height / 2, y1 = r3 ? (r2.top + r2.height / 2 + r3.top + r3.height / 2) / 2 : r2.top + r2.height * 0.75;
    const mk = (t, y) => new PointerEvent(t, { bubbles: true, cancelable: true, clientX: a.left + 2, clientY: y, pointerId: 1, pointerType: 'mouse', button: 0, buttons: 1 });
    grip.dispatchEvent(mk('pointerdown', y0)); grip.dispatchEvent(mk('pointermove', y1)); grip.dispatchEvent(mk('pointerup', y1));
  });
  await p.waitForTimeout(500);
  const control = await domOrder();
  console.log('CONTROL: ' + JSON.stringify(control));
  assert.notDeepEqual(control, ['One', 'Two', 'Three'], 'the grip moves a row with a healthy store: ' + JSON.stringify(control));
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    window.__unstub = () => { Storage.prototype.setItem = orig; };
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-library.v1') throw new DOMException('The quota has been exceeded.', 'QuotaExceededError'); return orig.call(this, k, v); };
  });
  await p.evaluate(() => { const m = document.getElementById('queueModeMsg'); if (m) m.textContent = ''; });
  const before = { store: await storeOrder(), dom: await domOrder() };
  console.log('BEFORE: ' + JSON.stringify(before));
  await p.evaluate(() => { const b = Array.prototype.slice.call(document.querySelectorAll('#queueList .q-move button')).filter(x => (x.getAttribute('aria-label') || '').indexOf('Move down') >= 0)[0]; if (b) b.click(); });
  await p.waitForTimeout(600);
  const chips = { store: await storeOrder(), dom: await domOrder(), msg: await msg() };
  console.log('CHIPS: ' + JSON.stringify(chips));
  await p.evaluate(() => { const m = document.getElementById('queueModeMsg'); if (m) m.textContent = ''; });
  await p.evaluate(() => {
    const rows = Array.prototype.slice.call(document.querySelectorAll('#queueList li'));
    const grip = rows[0] && rows[0].querySelector('[aria-label^="Drag to reorder"]');
    if (!grip) return;
    const a = grip.getBoundingClientRect(), r2 = rows[1].getBoundingClientRect(), r3 = rows[2] && rows[2].getBoundingClientRect();
    const y0 = a.top + a.height / 2, y1 = r3 ? (r2.top + r2.height / 2 + r3.top + r3.height / 2) / 2 : r2.top + r2.height * 0.75;
    const mk = (t, y) => new PointerEvent(t, { bubbles: true, cancelable: true, clientX: a.left + 2, clientY: y, pointerId: 1, pointerType: 'mouse', button: 0, buttons: 1 });
    grip.dispatchEvent(mk('pointerdown', y0)); grip.dispatchEvent(mk('pointermove', y1)); grip.dispatchEvent(mk('pointerup', y1));
  });
  await p.waitForTimeout(600);
  const drag = { store: await storeOrder(), dom: await domOrder(), msg: await msg() };
  console.log('DRAG: ' + JSON.stringify(drag));
  console.log('STORES: before ' + JSON.stringify(before.store) + ' | after chips ' + JSON.stringify(chips.store) + ' | after drag ' + JSON.stringify(drag.store));
  assert.deepEqual(chips.store, before.store, 'the store refused the move, so it still holds the old order: ' + JSON.stringify(chips.store));
  assert.ok(!/^Moved down/.test(chips.msg), 'a refused move does not say the row moved: the line reads ' + JSON.stringify(chips.msg));
  assert.ok(drag.msg.indexOf('Queue order updated.') < 0, 'a refused drag does not say the order updated: the line reads ' + JSON.stringify(drag.msg));
  await p.evaluate(() => { if (window.__unstub) window.__unstub(); });
});
