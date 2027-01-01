// Round 17368 (w3-storage): a per-file memory the device refuses to store is not counted as restored.
// Measured on the tip: a backup whose settings.vmem carries one video this device has never seen, with vp-vmem.v1
// refusing every write, leaves the store exactly as it was and the import line says nothing about per-file memories -
// it says "Could not store the saved rows from that file - the browser refused the save." The half that makes this
// worth holding: a file that also carries a memory the device already holds DOES count that one ("Per-file memories
// restored: 1"), because the count is the file's rows the device now holds, not the rows the file carried.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [], pls: [] }));
    localStorage.setItem('vp-vmem.v1', JSON.stringify({ dQw4w9WgXcQ: { speed: 1.5 } }));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(800);
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click('#libExport')]);
  const fs = require('fs');
  const bk = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  if (!bk.settings) bk.settings = {};
  bk.settings.vmem = { vid00000009: { speed: 0.5 } };
  await p.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (String(k) === 'vp-vmem.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
      return real.call(this, k, v);
    };
  });
  await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(bk)) });
  await p.waitForSelector('#vpAskBg button', { timeout: 10000 }).catch(() => {});
  const answered = await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    if (!bg) return false;
    const b = Array.from(bg.querySelectorAll('button')).find((x) => (x.textContent || '').trim() === 'Import');
    if (!b) return false;
    b.click();
    return true;
  });
  assert.ok(answered, 'the import confirm was on screen to press');
  let out = null;
  for (let i = 0; i < 40; i++) {
    out = await p.evaluate(() => ({
      store: localStorage.getItem('vp-vmem.v1'),
      msg: (document.getElementById('libBackupMsg') || {}).textContent.replace(/\s+/g, ' ').trim(),
    }));
    if (/Could not store the saved rows|browser storage is full or blocked/.test(out.msg)) break;
    await p.waitForTimeout(250);
  }
  assert.equal(out.store, '{"dQw4w9WgXcQ":{"speed":1.5}}', 'a refused write leaves the per-file memories exactly as they were: ' + JSON.stringify(out.store));
  assert.match(out.msg, /Could not store the saved rows from that file|browser storage is full or blocked/, 'the line names the refusal: ' + JSON.stringify(out.msg));
  assert.doesNotMatch(out.msg, /Per-file memories restored/, 'and does not count a memory the device never stored: ' + JSON.stringify(out.msg));
  assert.deepEqual(errors, []);
  console.log('PASS a per-file memory the device refuses is not counted as restored');
}).catch((e) => { console.error(e); process.exitCode = 1; });
