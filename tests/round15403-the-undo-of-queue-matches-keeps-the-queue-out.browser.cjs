// Round 15403: the Undo after "Queue matches" says "Queue restored" and the rows leave the screen, but the store
// keeps them - the two videos are back in the queue after a reload.
//
// Measured on the base with a queue of two, two favourites and one Watch later row, all but two matching "mango":
// "Queue matches" writes the queue at four rows (one library write, q=4). Pressing Undo writes NO library row at
// all (only the activity log), the screen drops back to two queue rows and the toast says "Queue restored" - and
// localStorage still holds four, so the next open draws the two videos the undo claimed to take out. The save's
// merge repairs a row this tab wrote less than 15 s ago (libWroteFresh7472), and the undo never told it the row was
// removed on purpose; libWroteDrop7472 exists for exactly that and this callback did not call it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const vid = (pre, i) => (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11);
  const lib = {
    queue: [{ id: vid('q', 1), title: 'Queue alpha', dur: 600 }, { id: vid('q', 2), title: 'Queue mango', dur: 600 }],
    favs: [{ id: vid('f', 1), title: 'Fav mango', dur: 600 }, { id: vid('f', 2), title: 'Fav alpha', dur: 600 }],
    later: [{ id: vid('l', 1), title: 'Later mango', dur: 600 }],
    hist: [], playlists: [],
  };
  await p.addInitScript(() => {
    window.__libWrites = [];
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (String(k) === 'vp-library.v1') {
        let n = -1;
        try { n = (JSON.parse(v).queue || []).length; } catch (e) {}
        window.__libWrites.push(n);
      }
      return orig.call(this, k, v);
    };
  });
  const seed = () => p.evaluate((lib) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-lang-offer.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, lib);
  const storeQueue = () => p.evaluate(() => {
    try { return (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length; } catch (e) { return -1; }
  });
  const queueRows = () => p.evaluate(() => document.querySelectorAll('#queueList li.lib-item').length);
  const open = async () => {
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(900);
    await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
    await p.waitForTimeout(400);
  };

  await seed();
  await boot();
  await open();
  await p.evaluate(() => { const b = document.querySelector('#libSearch'); b.value = 'mango'; b.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.waitForTimeout(1300);

  await p.evaluate(() => { window.__libWrites = []; const b = Array.from(document.querySelectorAll('button')).find((x) => /^Queue matches/.test((x.innerText || '').trim())); b.click(); });
  await p.waitForTimeout(900);
  const afterPress = { store: await storeQueue(), rows: await queueRows(), writes: await p.evaluate(() => window.__libWrites) };
  console.log('A after the press: ' + JSON.stringify(afterPress));
  assert.equal(afterPress.store, 4, 'the press puts the two matching videos in the queue: ' + JSON.stringify(afterPress));
  assert.equal(afterPress.rows, 4, 'and the queue draws them: ' + JSON.stringify(afterPress));
  assert.ok(afterPress.writes.indexOf(4) >= 0, 'and the store was written with them: ' + JSON.stringify(afterPress.writes));

  await p.evaluate(() => { window.__libWrites = []; const b = Array.from(document.querySelectorAll('#vpToast button')).find((x) => /undo/i.test((x.innerText || '') + (x.getAttribute('aria-label') || ''))); b.click(); });
  await p.waitForTimeout(1200);
  const afterUndo = { store: await storeQueue(), rows: await queueRows(), writes: await p.evaluate(() => window.__libWrites),
    toast: await p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? (t.innerText || '').replace(/\s+/g, ' ').trim() : null; }) };
  console.log('B after the undo: ' + JSON.stringify(afterUndo));
  assert.equal(afterUndo.rows, 2, 'the undo takes the two videos out of the queue on the screen: ' + JSON.stringify(afterUndo));
  assert.equal(afterUndo.store, 2, 'and the store the undo just claimed to restore holds two, not the four it started with: ' + JSON.stringify(afterUndo));
  assert.ok(afterUndo.writes.indexOf(2) >= 0, 'because the undo wrote the queue back: ' + JSON.stringify(afterUndo));

  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1500);
  await open();
  const afterReload = { store: await storeQueue(), rows: await queueRows() };
  console.log('C after the reload: ' + JSON.stringify(afterReload));
  assert.equal(afterReload.store, 2, 'the next open finds the queue the undo left: ' + JSON.stringify(afterReload));
  assert.equal(afterReload.rows, 2, 'and draws two rows, not the two videos the undo claimed to take out: ' + JSON.stringify(afterReload));
});
