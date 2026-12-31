// Run: node tests/round7463-per-file-memory-refused-warns.browser.cjs
// Round 7463: the three per-file memories a device file builds up - speed (vp-lpspeeds.v1), volume
// (vp-lpvols.v1) and the equalizer (vp-lpeqs.v1) - each saved inside a bare catch, so on a full device the
// file "kept" its speed and the value was gone at the next open with no warning at all, unlike every other
// store that has warned through the storage note since round 475. All three warn now.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => { localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lpSpdMem299: true, lpVolMem301: true, lpEqMem302: true })); });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  // the stub has to be installed after the page loads, or the reload drops it
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-lpspeeds.v1' || k === 'vp-lpvols.v1' || k === 'vp-lpeqs.v1') throw new Error('QuotaExceededError');
      return orig.call(this, k, v);
    };
  });
  const out = await p.evaluate(async () => {
    const v = document.getElementById('lpVideo');
    if (!v) return { err: 'the player element was not found' };
    if (typeof window.__vpMemSpeed299 !== 'function') return { err: 'the per-file speed memory is not exposed' };
    v.dataset.fileName276 = 'lesson.mp4'; v.dataset.fileSize5575 = '12345'; v.dataset.fileModified7544 = '1700000000000';
    window.__vpMemSpeed299(1.5);
    const seen = [];
    for (let i = 0; i < 30; i++) {
      const t = (document.getElementById('vpToast') || {}).textContent || '';
      if (t && seen.indexOf(t) < 0) seen.push(t);
      await new Promise(function (r) { setTimeout(r, 50); });
    }
    return { seen: seen };
  });
  assert.ok(!out.err, out.err);
  assert.ok(out.seen.some(function (t) { return /storage is full or blocked/.test(t); }),
    'a refused per-file memory write must warn through the storage note; saw ' + JSON.stringify(out.seen));
  assert.deepEqual(errors, []);
  console.log('PASS a refused per-file memory write warns');
}).catch(e => { console.error(e); process.exitCode = 1; });
