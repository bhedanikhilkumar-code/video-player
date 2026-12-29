// Run: node tests/round7446-snapshot-save-refused.browser.cjs
// Round 7446: the Queue snapshots card wrote through savePrefs() and never looked at the result,
// so on a full device it said "Snapshot saved." and listed the snapshot, which was gone at the
// next open. Now the toast waits for the write and the phantom row is taken back.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'aaa00000001', title: 'one' }, { id: 'aaa00000002', title: 'two' }],
      favs: [], later: [], hist: []
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({}));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  // the stub has to be installed after the page loads, or the reload drops it
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-prefs.v1') throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
  });
  const out = await p.evaluate(async () => {
    const btn = document.getElementById('snapSave269');
    if (!btn) return { err: 'the Save snapshot chip was not found' };
    btn.click();
    const seen = [];
    for (let i = 0; i < 30; i++) {
      const t = (document.getElementById('vpToast') || {}).textContent || '';
      if (t && seen.indexOf(t) < 0) seen.push(t);
      await new Promise(function (r) { setTimeout(r, 50); });
    }
    return { seen: seen, list: (document.getElementById('snapList269') || {}).textContent || '' };
  });
  assert.ok(!out.err, out.err);
  assert.ok(!out.seen.some(function (t) { return /Snapshot saved/.test(t); }),
    'a refused write must not toast "Snapshot saved"; saw ' + JSON.stringify(out.seen.slice(0, 3)));
  assert.match(out.list, /No snapshots yet/, 'the refused snapshot must not stay listed: ' + out.list.slice(0, 120));
  assert.deepEqual(errors, []);
  console.log('PASS a refused snapshot write is not listed and does not claim to be saved');
}).catch(e => { console.error(e); process.exitCode = 1; });
