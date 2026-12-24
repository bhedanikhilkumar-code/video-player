// Run: node tests/round7457-history-row-remove-refused.browser.cjs
// Round 7457: a history row's Remove chip said "Removed from history." (spoken status and toast) from the
// row it had just taken out of memory, whatever saveLib() returned, so on a full device the row came back
// at the next open after the app had said it was gone. Both now wait for the write result.
//
// ROUND 8773 REVERSED ONE EXPECTATION HERE, ON PURPOSE. 7457 stopped the app claiming the removal but left the row
// dropped on screen, so for the rest of the session the person saw a removal that had not happened - it only came
// back at the next open, which is the very thing this file was written about. Round 8773 made a refused library write
// restore every list from the store, so the row now stays on screen and the storage note says why. The assertion below
// was written the other way round and is now the opposite: two rows, not one.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], later: [], favs: [],
      hist: [{ id: 'ccc00000001', title: 'one' }, { id: 'ccc00000002', title: 'two' }]
    }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  // the stub has to be installed after the page loads, or the reload drops it
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-library.v1') throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
  });
  const out = await p.evaluate(async () => {
    const list = document.getElementById('histList');
    if (!list) return { err: 'the history list was not found' };
    const chip = Array.prototype.slice.call(list.querySelectorAll('li .chip')).filter(function (b) {
      return /^Remove/.test(b.getAttribute('aria-label') || '');
    })[0];
    if (!chip) return { err: 'the history row Remove chip was not found' };
    chip.click();
    const seen = [];
    for (let i = 0; i < 30; i++) {
      const t = (document.getElementById('vpToast') || {}).textContent || '';
      if (t && seen.indexOf(t) < 0) seen.push(t);
      await new Promise(function (r) { setTimeout(r, 50); });
    }
    const msg = document.getElementById('libListMsg');
    var lib = {}; try { lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); } catch (e) {}
    return { seen: seen, rows: list.querySelectorAll('li.lib-item').length, stored: (lib.hist || []).length, said: (msg && msg.textContent) || '' };
  });
  assert.ok(!out.err, out.err);
  assert.equal(out.rows, 2, 'a refused removal leaves the row on screen, because the store still holds it: saw ' + out.rows);
  assert.equal(out.stored, 2, 'and the store still holds both rows: saw ' + out.stored);
  assert.ok(!out.seen.some(function (t) { return /Removed from history/.test(t); }),
    'a refused library write must not claim the row was removed; saw ' + JSON.stringify(out.seen.slice(0, 3)));
  assert.ok(!/Removed from history/.test(out.said), 'the spoken status must not claim it either: ' + JSON.stringify(out.said));
  assert.ok(out.seen.some(function (t) { return /storage is full or blocked/.test(t); }),
    'the storage note must appear: ' + JSON.stringify(out.seen));
  assert.deepEqual(errors, []);
  console.log('PASS a refused history-row remove is neither claimed nor shown as done');
}).catch(e => { console.error(e); process.exitCode = 1; });
