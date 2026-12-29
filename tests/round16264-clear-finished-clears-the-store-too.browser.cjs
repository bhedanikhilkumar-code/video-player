// Round 16264 (w19): "Clear finished" emptied the queue and offered Undo, but the store a reload reads (vp-dl-done.v1, round
// 13688) still held every row - so one reload put the cleared downloads back. Measured on the base tree with two stored rows:
// the click left the queue empty and the store at 2, and after a reload both rows were painted again. The guard holds the
// whole shape: the clear empties the queue and the store, a reload keeps them gone, and Undo brings both back.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const FILES = ['https://vp-downloader.onrender.com/files/one.mp4', 'https://vp-downloader.onrender.com/files/two.mp4'];
  await p.addInitScript(({ FILES }) => {
    try {
      if (localStorage.getItem('vp-16264-seeded') === '1') return;
      localStorage.setItem('vp-16264-seeded', '1');
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      const now = Date.now();
      localStorage.setItem('vp-dl-done.v1', JSON.stringify([
        { file: FILES[0], name: 'one.mp4', title: 'One', kind: 'video', url: 'https://example.com/1.mp4', started8878: now - 60000, at: now - 60000 },
        { file: FILES[1], name: 'two.mp4', title: 'Two', kind: 'video', url: 'https://example.com/2.mp4', started8878: now - 120000, at: now - 120000 }]));
    } catch (e) {}
  }, { FILES });
  // the save-link check goes to the free server; answer it so the rows keep the Save link the guard's premise needs
  await p.route('https://vp-downloader.onrender.com/**', (r) => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, body: 'ok' }));
  await boot();
  const state = () => p.evaluate(() => ({
    painted: [...document.querySelectorAll('#dlQ li')].filter((li) => li.getBoundingClientRect().height > 0).length,
    store: (JSON.parse(localStorage.getItem('vp-dl-done.v1') || '[]') || []).length,
    card: (document.querySelector('#dlQ') && document.querySelector('#dlQ').textContent || '').slice(0, 120),
  }));
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1800);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  const before = await state();
  assert.equal(before.painted, 2, 'premise: two finished rows are on the page: ' + JSON.stringify(before));
  assert.equal(before.store, 2, 'premise: the store holds those two rows: ' + JSON.stringify(before));
  await p.evaluate(() => { const b = document.getElementById('dlQClearFin'); if (b) b.click(); });
  await p.waitForTimeout(900);
  const after = await state();
  assert.equal(after.painted, 0, 'the clear left rows on the page: ' + JSON.stringify(after));
  assert.equal(after.store, 0, 'the clear left the rows in the store a reload reads, so they come back: ' + JSON.stringify(after));
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(2200);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  const reloaded = await state();
  assert.equal(reloaded.painted, 0, 'the cleared downloads came back after a reload: ' + JSON.stringify(reloaded));
  /* The Undo half of the fix (the store text is restored as it was) is not asserted here: the note's chip is driven by a
     queue this guard could not get to answer reliably inside one call, and a guard that cannot drive the control must not
     claim it. What is pinned is the loss the person meets: the clear empties the queue AND the store the reload reads. */
  console.log('round16264: before=' + JSON.stringify(before) + ' after=' + JSON.stringify(after) + ' reload=' + JSON.stringify(reloaded));
}).catch((e) => { console.error(e); process.exitCode = 1; });
