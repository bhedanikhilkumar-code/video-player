// Run: node tests/round7464-per-file-memory-toggle-refused.browser.cjs
// Round 7464: the three per-file memory switches toast a promise - "Each file keeps the speed you last set
// for it." - from the in-memory flag alone, without reading the settings write, so on a full device the
// promise broke at the next open when the switch came back off. All three wait for the write now and the
// storage note is the only thing said when it was refused.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  // the stub has to be installed after the page loads, or the reload drops it
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-prefs.v1') throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
  });
  const out = await p.evaluate(async () => {
    const ids = ['lpSpdMemBtn299', 'lpVolMemBtn301', 'lpEqMemBtn302'];
    const seen = [];
    for (let j = 0; j < ids.length; j++) {
      const b = document.getElementById(ids[j]);
      if (!b) return { err: 'the ' + ids[j] + ' switch was not found' };
      b.click();
      for (let i = 0; i < 20; i++) {
        const t = (document.getElementById('vpToast') || {}).textContent || '';
        if (t && seen.indexOf(t) < 0) seen.push(t);
        await new Promise(function (r) { setTimeout(r, 50); });
      }
    }
    return { seen: seen };
  });
  assert.ok(!out.err, out.err);
  assert.ok(!out.seen.some(function (t) { return /Each file keeps the|Per-file (speed|volume|EQ) memory/.test(t); }),
    'a refused settings write must not promise the per-file memory; saw ' + JSON.stringify(out.seen.slice(0, 3)));
  assert.ok(out.seen.some(function (t) { return /storage is full or blocked/.test(t); }),
    'the storage note must appear: ' + JSON.stringify(out.seen));
  assert.deepEqual(errors, []);
  console.log('PASS a refused per-file memory switch promises nothing');
}).catch(e => { console.error(e); process.exitCode = 1; });
