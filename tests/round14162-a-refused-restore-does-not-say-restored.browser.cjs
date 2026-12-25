// Round 14162 (w3-storage): a restore the browser refuses says so instead of saying Restored.
// Measured on the base: with the storage refusing writes, the refused-rows card's Restore still said "Restored <title>" -
// and because both writes were swallowed by an empty catch, the row was gone from the refused list and not in the
// library: the person was told a row came back that they could no longer find anywhere.
const assert = require('node:assert/strict');
const R = __dirname + '/';
require(R + 'round538-harness.cjs')(async ({ p, boot, errors }) => {
  const YT = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
  await boot();
  // one row the load refuses itself, so the reason the panel shows is the load's own
  await p.evaluate((yt) => {
    localStorage.setItem('vp-library.refused.v1', JSON.stringify({ v: 1, rows: [], dropped: 0 }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [{ id: 'shortid12', url: yt, title: 'Wrong-shape id row', t: 11 }], favs: [], queue: [], later: []
    }));
  }, YT);
  await boot();
  await p.waitForTimeout(1200);
  const seeded = await p.evaluate(() => {
    const b = document.getElementById('refusedShow9418');
    return { chip: b ? (b.textContent || '').trim() : null };
  });
  assert.ok(seeded.chip, 'the library line offers the refused rows: ' + JSON.stringify(seeded));

  // now the browser refuses writes, and the person presses Restore
  await p.evaluate(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (String(k).indexOf('vp-') === 0) { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
      return setItem.call(this, k, v);
    };
    document.getElementById('refusedShow9418').click();
  });
  await p.waitForTimeout(500);
  const said = await p.evaluate(() => {
    const b = document.querySelector('#refusedList9418 [data-refused9418="0"] [data-restore9418]');
    if (!b) return { clicked: false };
    b.click();
    return { clicked: true };
  });
  assert.equal(said.clicked, true, 'the refused row offers Restore: ' + JSON.stringify(said));
  await p.waitForTimeout(800);
  const after = await p.evaluate(() => {
    const say = (document.getElementById('refusedSay9418') || {}).textContent || '';
    let store = null; try { store = JSON.parse(localStorage.getItem('vp-library.refused.v1') || 'null'); } catch (e) { store = null; }
    return { say: say.trim(), rowsLeft: store && Array.isArray(store.rows) ? store.rows.length : -1 };
  });
  assert.doesNotMatch(after.say, /^Restored/i, 'a refused restore does not say Restored: ' + JSON.stringify(after));
  assert.match(after.say, /could not save|full or blocked/i, 'it says the save was refused: ' + JSON.stringify(after));
  assert.equal(after.rowsLeft, 1, 'the row stays on the refused list, so it can be tried again: ' + JSON.stringify(after));
  assert.deepEqual(errors, []);
  console.log('PASS a refused restore says the save was refused and keeps the row on the list instead of saying Restored');
}).catch((error) => { console.error(error); process.exitCode = 1; });
