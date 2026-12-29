// Round 16281 (w19): a finished download row taken out with its own "x" came back after a reload. app-2 keeps finished rows
// in vp-dl-done.v1 so a reload can offer their Save links (round 13688); the row's Remove filtered the in-memory queue only,
// so the store still held the row. Measured on the base tree with two stored rows: after the click one row was painted and
// the store still read 2, and one reload painted both again. Round 16264 fixed the same loss for "Clear finished"; this is the
// single-row control it left behind. The guard holds the removal and the reload, and refuses to pass on a queue that never
// had two rows.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const FILES = ['https://vp-downloader.onrender.com/files/one.mp4', 'https://vp-downloader.onrender.com/files/two.mp4'];
  await p.addInitScript(({ FILES }) => {
    try {
      if (localStorage.getItem('vp-16281-seeded') === '1') return;
      localStorage.setItem('vp-16281-seeded', '1');
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      const now = Date.now();
      localStorage.setItem('vp-dl-done.v1', JSON.stringify([
        { file: FILES[0], name: 'one.mp4', title: 'One', kind: 'video', url: 'https://example.com/1.mp4', started8878: now - 60000, at: now - 60000 },
        { file: FILES[1], name: 'two.mp4', title: 'Two', kind: 'video', url: 'https://example.com/2.mp4', started8878: now - 120000, at: now - 120000 }]));
    } catch (e) {}
  }, { FILES });
  await p.route('https://vp-downloader.onrender.com/**', (r) => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, body: 'ok' }));
  await boot();
  const state = () => p.evaluate(() => ({
    painted: [...document.querySelectorAll('#dlQ li')].filter((li) => li.getBoundingClientRect().height > 0).length,
    store: (JSON.parse(localStorage.getItem('vp-dl-done.v1') || '[]') || []).length,
  }));
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1800);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  const before = await state();
  assert.equal(before.painted, 2, 'premise: two finished rows are on the page: ' + JSON.stringify(before));
  assert.equal(before.store, 2, 'premise: the store holds those two rows: ' + JSON.stringify(before));
  await p.evaluate(() => { const b = document.querySelector('#dlQ li [data-qkind="remove"]'); if (b) b.click(); });
  await p.waitForTimeout(900);
  const after = await state();
  assert.equal(after.painted, 1, 'the x left the row on the page: ' + JSON.stringify(after));
  assert.equal(after.store, 1, 'the row taken out with its x is still in the store a reload reads, so it comes back: ' + JSON.stringify(after));
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(2200);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  const reloaded = await state();
  assert.equal(reloaded.painted, 1, 'the row removed with its x came back after a reload: ' + JSON.stringify(reloaded));
  console.log('round16281: before=' + JSON.stringify(before) + ' after=' + JSON.stringify(after) + ' reload=' + JSON.stringify(reloaded));
}).catch((e) => { console.error(e); process.exitCode = 1; });
