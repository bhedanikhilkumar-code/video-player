/* Round %NUM% (w31): clearing a 10,000-row list no longer builds a "recently removed" bin of thousands on the way.
   The bin holds 20. The track that fills it unshifted one entry per removal and only cut the list to 20 at the end, so a
   clear of 10,000 favourites grew it to 10,000 entries and filtered a list that grew with them - about 50 million
   comparisons, measured as a single 1,468 ms long task on a 390x844 page. The cap is kept on every insert now.

   The guard pins both halves:
     1. the clear's longest long task is under 800 ms - the base measured 1,468 ms, this tree measures 334 ms, so the
        bound sits between them with room for a slower box
     2. the outcome is unchanged: the favourites are gone, the recently removed store still holds at most its 20, and
        Undo brings all 10,000 back with no duplicates - a faster clear that lost the rows would be the worse lie */
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => { window.vpConfirm = async () => true; });
  const rows = (n, prefix, t0) => Array.from({ length: n }, (_, i) => ({ id: prefix + String(i).padStart(10, '0'), title: 'Row ' + i + ' with a title worth searching for', ts: t0 + i * 1000 }));
  const N = 10000;
  const backup = { app: 'hd-video-player', version: 2, exportedAt: new Date().toISOString(),
    queue: rows(50, 'q', 1700000000000), favourites: rows(N, 'f', 1700000000000), later: rows(50, 'l', 1700000000000), history: rows(20, 'h', 1700000000000) };
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await p.waitForFunction(() => { const e = document.getElementById('libBackupMsg'); return e && /Imported|Nothing new/.test(e.textContent); }, null, { timeout: 120000 });
  await p.waitForTimeout(1500);

  const clear = await p.evaluate(async () => {
    const lt = []; try { new PerformanceObserver((l) => l.getEntries().forEach((e) => lt.push(Math.round(e.duration)))).observe({ entryTypes: ['longtask'] }); } catch (e) {}
    const btn = document.getElementById('favClearBtn');
    if (!btn) return { error: 'no favClearBtn' };
    btn.click();
    await new Promise((r) => setTimeout(r, 2500));
    const d = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    let bin = []; try { bin = JSON.parse(localStorage.getItem('vp-bin.v1') || '[]') || []; } catch (e) {}
    return { longest: lt.length ? Math.max.apply(null, lt) : 0, longTasks: lt, favs: (d.favs || []).length, bin: bin.length,
      toast: ((document.getElementById('vpToast') || {}).textContent || '').slice(0, 160) };
  });
  assert.ok(!clear.error, 'the clear control is missing: ' + clear.error);
  assert.ok(clear.longest < 800, 'clearing ' + N + ' favourites blocked the page for ' + clear.longest + ' ms - the base measured 1,468 ms and this bound is 800');
  assert.equal(clear.favs, 0, 'the clear left ' + clear.favs + ' favourites');
  assert.ok(clear.bin <= 20, 'the recently removed store holds ' + clear.bin + ' entries, over its 20');

  const undo = await p.evaluate(async () => {
    const btns = Array.from(document.querySelectorAll('#vpToast button'));
    const b = btns.find((x) => /Undo/i.test(x.textContent || ''));
    if (!b) return { error: 'no undo button', buttons: btns.map((x) => x.textContent) };
    b.click();
    await new Promise((r) => setTimeout(r, 2500));
    const d = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    const favs = d.favs || [];
    return { n: favs.length, dupes: new Set(favs.map((x) => x.id)).size !== favs.length };
  });
  assert.ok(!undo.error, 'Undo is missing after the clear: ' + JSON.stringify(undo.buttons));
  assert.equal(undo.n, N, 'Undo brought back ' + undo.n + ' of ' + N + ' favourites');
  assert.equal(undo.dupes, false, 'Undo brought a row back twice');
  assert.deepEqual(errors, []);
  console.log('PASS clearing ' + N + ' favourites blocked the page ' + clear.longest + ' ms (base 1,468 ms), the bin held ' + clear.bin + ', and Undo restored all ' + undo.n);
}).catch((e) => { console.error(e); process.exitCode = 1; });
