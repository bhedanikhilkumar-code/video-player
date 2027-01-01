// Round 9346: the import set gotSettings after the per-video write without asking whether it landed, so a device
// that refused vp-vmem.v1 still read a clean restore: the card named the settings that came back and never showed
// the storage line that a refused settings write already raises (round 7426). The per-video count itself was honest
// since 7642 - it is read from the store - which is exactly why the silence was the whole defect: the numbers said
// zero and the card still read as a restore.
const assert = require('node:assert/strict');
const vid = n => String(n).padStart(11, '0');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await boot();
  const backup = { settings: { prefs: { volume: 70 }, vmem: { [vid(70)]: { speed: 1.5, vol: 60 } } } };
  await p.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-vmem.v1') throw new Error('QuotaExceededError'); return real.call(this, k, v); };
  });
  await p.evaluate(() => { window.vpConfirm = null; });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await p.waitForFunction(() => document.getElementById('libBackupMsg').textContent.length > 0, null, { timeout: 15000 });
  const msg = await p.evaluate(() => document.getElementById('libBackupMsg').textContent);
  assert.match(msg, /Could not save: browser storage is full or blocked\./,
    'the import must say the per-video write was refused instead of reading as a clean restore: ' + msg);
  const stored = await p.evaluate(() => localStorage.getItem('vp-vmem.v1'));
  assert.equal(stored, null, 'and the store it refused holds nothing');
  console.log('PASS the import warns when the per-video write is refused');
}).catch(e => { console.error(e); process.exitCode = 1; });
