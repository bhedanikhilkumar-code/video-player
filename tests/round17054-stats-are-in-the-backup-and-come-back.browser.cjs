// Round 99912 (w3): the watch stats are in the backup and come back
// Seeded with the shape the app itself writes (read from the export's own builder), exported, wiped, then imported back.
const fs = require('node:fs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const SEED = {"total":3,"plays":3,"videos":{"F7AAAAAAAA1":3}};
  const KEY = 'vp-stats.v1';
  await p.addInitScript((s) => {
    try {
      if (sessionStorage.getItem('__seed99912')) return;
      sessionStorage.setItem('__seed99912', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-tips-off.v1', '1');
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], later: [], queue: [], favs: [{ id: 'F7AAAAAAAA1', title: 'Fav one', dur: 600, ts: Date.now() - 30000 }] }));
      localStorage.setItem(s.key, JSON.stringify(s.value));
    } catch (e) {}
  }, { key: KEY, value: SEED });
  await boot();
  await p.waitForTimeout(1600);
  const [download] = await Promise.all([p.waitForEvent('download', { timeout: 25000 }), p.click('#libExport')]);
  const file = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  assert.equal(file.stats.total, 3, 'the payload carries the watch count: ' + JSON.stringify(file.stats).slice(0, 200));
  assert.equal(file.stats.plays, 3, 'and the play count: ' + String(file.stats.plays));
  assert.deepEqual(file.stats.videos, { F7AAAAAAAA1: 3 }, 'and the per-video count: ' + JSON.stringify(file.stats.videos));
  await p.evaluate((k) => localStorage.removeItem(k), KEY);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 30000 });
  await p.waitForTimeout(1400);
  const gone = await p.evaluate((k) => localStorage.getItem(k), KEY);
  assert.equal(gone, null, 'the store is gone before the import: ' + String(gone));
  await p.evaluate((text) => {
    const input = document.getElementById('libImportFile');
    const dt = new DataTransfer();
    dt.items.add(new File([text], 'backup.json', { type: 'application/json' }));
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, JSON.stringify(file));
  await p.waitForTimeout(800);
  await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    if (!bg) return;
    const b = Array.from(bg.querySelectorAll('button')).find(x => (x.textContent || '').trim() === 'Import');
    if (b) b.click();
  });
  await p.waitForTimeout(2600);
  const back = await p.evaluate((k) => localStorage.getItem(k), KEY);
  assert.ok(back, 'the store is back after the import: ' + String(back));
  const st = JSON.parse(back);
  assert.equal(st.total, 3, 'and the watch count is back: ' + String(back).slice(0, 200));
  assert.equal(st.plays, 3, 'and the play count: ' + String(st.plays));
  assert.deepEqual(st.videos, { F7AAAAAAAA1: 3 }, 'and the per-video count: ' + JSON.stringify(st.videos));
  assert.deepEqual(errors, []);
  console.log('PASS stats are in the backup and come back');
}).catch(error => { console.error(error); process.exitCode = 1; });
