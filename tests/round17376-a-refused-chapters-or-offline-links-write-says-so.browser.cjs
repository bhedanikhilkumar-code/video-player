// Round 17376 (w3-storage): an import the device refuses for chapters or for offline links leaves those stores alone and
// the line says so. Measured on the tip: with vp-chapters.v1 refusing every write, a backup carrying one chapter set this
// device has never seen leaves vp-chapters.v1 exactly as it was and the line says "Could not store the saved rows from that
// file - the browser refused the save." with no "Chapters:" count; the same import with the write allowed DOES put the file's
// set in the store and counts it honestly ("Chapters: 2 files on this device, 1 of them from the backup"), so the refusal,
// not the cleaner, is what kept it out. With vp-offline-links.v1 refusing, the store stays as it was and the line itemises
// it: "Not restored from the file: Links saved while offline 1."
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const fs = require('fs');
  const seed = async (extra) => {
    await p.evaluate((m) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [], pls: [] }));
      Object.keys(m).forEach((k) => localStorage.setItem(k, m[k]));
    }, extra);
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(800);
  };
  const runImport = async (edit, refuseKey) => {
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click('#libExport')]);
    const bk = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    if (!bk.settings) bk.settings = {};
    edit(bk);
    if (refuseKey) {
      await p.evaluate((k) => {
        const real = Storage.prototype.setItem;
        Storage.prototype.setItem = function (kk, v) {
          if (String(kk) === k) { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
          return real.call(this, kk, v);
        };
      }, refuseKey);
    }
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
    const lines = [];
    for (let i = 0; i < 24; i++) {
      const l = await p.evaluate(() => {
        const el = document.getElementById('libBackupMsg');
        return el ? String(el.textContent || '').replace(/\s+/g, ' ').trim() : '';
      }).catch(() => '');
      if (l && lines.indexOf(l) === -1) lines.push(l);
      if (l && /Could not store the saved rows|browser storage is full or blocked/.test(l)) break;
      await p.waitForTimeout(250);
    }
    return lines.join(' || ');
  };
  const CH_SEED = JSON.stringify({ dQw4w9WgXcQ: [{ t: 5, n: 'my chapter' }] });
  const CH_FILE = { vid00000009: [{ t: 9, n: 'file chapter' }] };
  const OFF_SEED = JSON.stringify({ dQw4w9WgXcQ: 'https://example.test/mine.mp4' });
  const OFF_FILE = { vid00000009: 'https://example.test/file.mp4' };

  // Control: the same chapters import with the write allowed reaches the store and is counted honestly.
  await seed({ 'vp-chapters.v1': CH_SEED });
  let msg = await runImport((bk) => { bk.settings['vp-chapters.v1'] = CH_FILE; }, null);
  let store = await p.evaluate(() => localStorage.getItem('vp-chapters.v1'));
  assert.match(store || '', /vid00000009/, 'the control import does put the file chapters in the store: ' + JSON.stringify(store));
  assert.match(msg, /Chapters: 2 files on this device, 1 of them from the backup/, 'and counts what the device holds, not what the file carried: ' + JSON.stringify(msg));

  // A refused chapters write: the store stays as it was and the line names the refusal.
  await seed({ 'vp-chapters.v1': CH_SEED });
  msg = await runImport((bk) => { bk.settings['vp-chapters.v1'] = CH_FILE; }, 'vp-chapters.v1');
  store = await p.evaluate(() => localStorage.getItem('vp-chapters.v1'));
  assert.equal(store, CH_SEED, 'a refused chapters write leaves the chapters exactly as they were: ' + JSON.stringify(store));
  assert.match(msg, /Could not store the saved rows from that file|browser storage is full or blocked/, 'the line names the refusal: ' + JSON.stringify(msg));
  assert.doesNotMatch(msg, /Chapters:/, 'and claims no chapter count over a write the device refused: ' + JSON.stringify(msg));

  // A refused offline-links write: the store stays as it was and the line itemises what did not come back.
  await seed({ 'vp-offline-links.v1': OFF_SEED });
  msg = await runImport((bk) => { bk.settings['vp-offline-links.v1'] = OFF_FILE; }, 'vp-offline-links.v1');
  store = await p.evaluate(() => localStorage.getItem('vp-offline-links.v1'));
  assert.equal(store, OFF_SEED, 'a refused offline-links write leaves the links exactly as they were: ' + JSON.stringify(store));
  assert.match(msg, /Not restored from the file: Links saved while offline 1/, 'the line names the store that did not come back: ' + JSON.stringify(msg));
  assert.deepEqual(errors, []);
  console.log('PASS a refused chapters or offline-links write during import leaves the store alone and the line says so');
}).catch((e) => { console.error(e); process.exitCode = 1; });
