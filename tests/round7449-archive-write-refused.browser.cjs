// Run: node tests/round7449-archive-write-refused.browser.cjs
// Round 7449: saveArch388() swallowed every failure, so the chips that move rows in and out of
// the archive said it happened even when the device refused the write. The archive write now
// warns and reports itself, and the chips wait for it before they speak.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-archive388.v1', JSON.stringify([{ id: 'aaa00000001', title: 'one', archTs: 1700000000000 }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-archive-open388', '1');
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  // the stub has to be installed after the page loads, or the reload drops it
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-archive388.v1') throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
  });
  const out = await p.evaluate(async () => {
    const toggle = document.getElementById('laterArchBtn388');
    if (!toggle) return { err: 'the archive toggle was not found' };
    toggle.click();
    await new Promise(function (r) { setTimeout(r, 300); });
    const btn = Array.from(document.querySelectorAll('button')).find(function (b) {
      return /Remove from the archive for good/.test(b.getAttribute('aria-label') || '');
    });
    if (!btn) return { err: 'the archive remove chip was not found' };
    btn.click();
    const seen = [];
    for (let i = 0; i < 30; i++) {
      const t = (document.getElementById('vpToast') || {}).textContent || '';
      if (t && seen.indexOf(t) < 0) seen.push(t);
      await new Promise(function (r) { setTimeout(r, 50); });
    }
    return { seen: seen };
  });
  assert.ok(!out.err, out.err);
  assert.ok(!out.seen.some(function (t) { return /Removed from the archive/.test(t); }),
    'a refused archive write must not claim the row was removed; saw ' + JSON.stringify(out.seen.slice(0, 3)));
  assert.ok(out.seen.some(function (t) { return /storage is full or blocked/.test(t); }),
    'the storage note must appear: ' + JSON.stringify(out.seen));
  assert.deepEqual(errors, []);
  console.log('PASS a refused archive write does not claim the row was removed');
}).catch(e => { console.error(e); process.exitCode = 1; });
