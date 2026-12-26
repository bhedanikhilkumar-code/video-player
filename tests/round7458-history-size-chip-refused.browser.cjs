// Run: node tests/round7458-history-size-chip-refused.browser.cjs
// Round 7458: the History size chip wrote the new cap through savePrefs() and the trim through saveLib(),
// then said "History trimmed to the newest n" or "History now keeps up to n videos" without reading either
// result, so on a full device both came back as they were while the chip claimed the new size. Neither
// message is said now unless both writes landed; the storage note is the only thing said.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    const hist = [];
    for (let i = 0; i < 25; i++) hist.push({ id: 'ddd0000000' + (i < 10 ? '0' + i : i), title: 'v' + i, ts: Date.now() - i * 1000 });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], later: [], favs: [], hist: hist }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ histCap395: 200 }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  // the stub has to be installed after the page loads, or the reload drops it
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-library.v1' || k === 'vp-prefs.v1') throw new Error('QuotaExceededError');
      return orig.call(this, k, v);
    };
  });
  const out = await p.evaluate(async () => {
    const chip = document.getElementById('histKeepBtn395');
    if (!chip) return { err: 'the history size chip was not found' };
    const seen = [];
    const grab = async () => {
      for (let i = 0; i < 20; i++) {
        const t = (document.getElementById('vpToast') || {}).textContent || '';
        if (t && seen.indexOf(t) < 0) seen.push(t);
        await new Promise(function (r) { setTimeout(r, 50); });
      }
    };
    chip.click();
    await grab();
    const rows = document.querySelectorAll('#histList li.lib-item').length;
    chip.click();
    await grab();
    return { seen: seen, rows: rows, label: chip.textContent };
  });
  assert.ok(!out.err, out.err);
  assert.ok(out.rows <= 20, 'the trim itself must still happen on screen: saw ' + out.rows + ' rows');
  assert.ok(!out.seen.some(function (t) { return /History trimmed to the newest|History now keeps up to/.test(t); }),
    'a refused write must not claim the new history size; saw ' + JSON.stringify(out.seen.slice(0, 3)));
  assert.ok(out.seen.some(function (t) { return /storage is full or blocked/.test(t); }),
    'the storage note must appear: ' + JSON.stringify(out.seen));
  assert.deepEqual(errors, []);
  console.log('PASS a refused history-size write is not claimed');
}).catch(e => { console.error(e); process.exitCode = 1; });
