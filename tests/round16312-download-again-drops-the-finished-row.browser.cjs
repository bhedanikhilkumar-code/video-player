// Round 16312 (w19): "Download again" restarted the row but left the finished row in the store a reload reads
// (vp-dl-done.v1, round 13688), so a reload painted the finished row back with its dead Save link and no sign of the retry.
// Measured on the base tree with one stored row whose file answers 404: after the click the store still named the old file
// and one reload showed "Save link is no longer available" again. Rounds 16264 and 16281 closed the same loss for Clear
// finished and for the row's x; this is the third control that changes what the store should hold.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const FILE = 'https://vp-downloader.onrender.com/files/gone.mp4';
  await p.addInitScript(({ FILE }) => {
    try {
      if (localStorage.getItem('vp-16312-seeded') === '1') return;
      localStorage.setItem('vp-16312-seeded', '1');
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      const now = Date.now();
      localStorage.setItem('vp-dl-done.v1', JSON.stringify([
        { file: FILE, name: 'gone.mp4', title: 'Gone', kind: 'video', url: 'https://example.com/g.mp4', started8878: now - 60000, at: now - 60000 }]));
    } catch (e) {}
  }, { FILE });
  // the save-link check: that file is gone (404) so the row offers "Download again"; every other answer is fine
  await p.route('https://vp-downloader.onrender.com/**', (r) => {
    const u = r.request().url();
    if (/gone\.mp4/.test(u)) return r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: 'no' });
    return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, body: 'ok' });
  });
  await boot();
  const state = () => p.evaluate(() => ({
    painted: [...document.querySelectorAll('#dlQ li')].filter((li) => li.getBoundingClientRect().height > 0).length,
    store: (JSON.parse(localStorage.getItem('vp-dl-done.v1') || '[]') || []).map((x) => x && x.file).filter(Boolean),
    row: ((document.querySelector('#dlQ li') || {}).textContent || '').replace(/\s+/g, ' ').trim().slice(0, 160),
  }));
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(2200);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  const before = await state();
  assert.equal(before.painted, 1, 'premise: the stored row is on the page: ' + JSON.stringify(before));
  assert.match(before.row, /Save link is no longer available/, 'premise: the row offers Download again: ' + JSON.stringify(before));
  const clicked = await p.evaluate(() => { const b = document.querySelector('#dlQ li [data-qkind="again"]'); if (b) { b.click(); return true; } return false; });
  assert.equal(clicked, true, 'premise: the Download again control is on the row');
  await p.waitForTimeout(900);
  const after = await state();
  assert.deepEqual(after.store, [], 'the row restarted with Download again is still in the store a reload reads: ' + JSON.stringify(after));
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(2200);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  const reloaded = await state();
  assert.equal(reloaded.painted, 0, 'the finished row came back after a reload instead of the retry: ' + JSON.stringify(reloaded));
  console.log('round16312: before=' + JSON.stringify(before) + ' after=' + JSON.stringify(after) + ' reload=' + JSON.stringify(reloaded));
}).catch((e) => { console.error(e); process.exitCode = 1; });
