// The import counted every download it pushed onto the list, but only the newest ten are kept:
// a phone that already held eight downloads was told "Downloads restored: 5" when fewer actually
// survived the ten-row window. The count now follows what was kept. Timestamps here are fixed
// numbers so the window is the same on every run: three of the five imported rows are newer than
// the phone's eight, so exactly three survive and three of the phone's rows fall out.
const assert = require('node:assert/strict'), fs = require('node:fs');
const row = (url, t) => ({ url: 'https://example.test/' + url, title: url, kind: 'video', t });
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const backup = [row('a', 500), row('b', 600), row('c', 2000), row('d', 2100), row('e', 2200)];
  await p.evaluate(x => { localStorage.setItem('vp-dl-hist', JSON.stringify(x)); localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] })); }, backup);
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [download] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const data = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  assert.equal((data.dlHistory || []).length, 5, 'the file carries the five downloads');
  // Eight downloads already on the phone, all between the imported ones: three imported rows are
  // newer than every phone row, two are older.
  await p.evaluate(x => { localStorage.setItem('vp-dl-hist', JSON.stringify(x)); }, [1000, 1001, 1002, 1003, 1004, 1005, 1006, 1007].map(t => row('p' + t, t)));
  await p.evaluate(() => { window.vpConfirm = null; });
  const loaded = p.waitForEvent('load').catch(() => {});
  await p.locator('#libImportFile').setInputFiles({ name: 'dl.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  const msg = await p.evaluate(() => new Promise(resolve => {
    const el = document.getElementById('libBackupMsg'), seen = [];
    new MutationObserver(() => { seen.push(el.textContent); if (/Downloads restored/.test(el.textContent)) resolve(el.textContent); }).observe(el, { childList: true, characterData: true, subtree: true });
    setTimeout(() => resolve(seen.join(' | ')), 1800);
  }));
  assert.match(msg, /Downloads restored: 3/, 'the count follows the ten kept rows: ' + msg);
  await loaded; await p.waitForFunction(() => window.__vpMainOk325);
  const kept = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-dl-hist') || '[]'));
  assert.equal(kept.length, 10, 'the list holds ten: ' + kept.length);
  assert.equal(kept.filter(x => /example\.test\/(c|d|e)$/.test(x.url)).length, 3, 'the three newest imported rows are the ones kept');
  assert.deepEqual(errors, []);
  console.log('PASS the downloads count matches the rows that were kept');
}).catch(e => { console.error(e); process.exitCode = 1; });
