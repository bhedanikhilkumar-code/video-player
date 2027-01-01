// Round 17404 (w3-storage): a channels write the device refuses during import says so.
// Measured on the tip: the channels ride the backup as a list of {n, u}. A file carrying one channel the device has never
// seen, with the write allowed, lands it and the line says "Channels restored: 1". With vp-chans.v1 refusing every write the
// device keeps exactly its own channel and the line said nothing at all - it went straight on to "Settings restored." The
// refusal now counts into the same sentence the raw stores get: "Could not store the saved rows from that file - the browser
// refused the save."
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const fs = require('fs');
  const SEED = [{ n: 'Mine chan', u: '' }];
  const seed = async () => {
    await p.evaluate((s) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [], pls: [] }));
      localStorage.setItem('vp-chans.v1', JSON.stringify(s));
    }, SEED);
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(800);
  };
  const runImport = async (refuse) => {
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click('#libExport')]);
    const bk = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    assert.deepEqual(bk.channels, SEED, 'the export carries the channel the device holds: ' + JSON.stringify(bk.channels));
    bk.channels = SEED.concat([{ n: 'File chan', u: '' }]);
    if (refuse) {
      await p.evaluate(() => {
        const real = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, v) {
          if (String(k) === 'vp-chans.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
          return real.call(this, k, v);
        };
      });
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
    let line = '';
    for (let i = 0; i < 20; i++) {
      await p.waitForTimeout(250);
      const l = await p.evaluate(() => String((document.getElementById('libBackupMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim()).catch(() => '');
      if (l) line = l;
    }
    const store = JSON.parse(await p.evaluate(() => localStorage.getItem('vp-chans.v1') || '[]'));
    return { line, names: store.map((c) => c.n) };
  };

  // Control: the channel the file carries lands and is counted.
  await seed();
  let r = await runImport(false);
  assert.ok(r.names.indexOf('File chan') >= 0, 'the file channel lands on the device: ' + JSON.stringify(r.names));
  assert.match(r.line, /Channels restored: 1/, 'and the line counts it: ' + JSON.stringify(r.line));

  // Refused: the device keeps exactly its own channel and the line names the refusal.
  await seed();
  r = await runImport(true);
  assert.deepEqual(r.names, ['Mine chan'], 'a refused write leaves the channels exactly as they were: ' + JSON.stringify(r.names));
  assert.match(r.line, /Could not store the saved rows from that file|browser storage is full or blocked/, 'the line names the refusal: ' + JSON.stringify(r.line));
  assert.doesNotMatch(r.line, /Channels restored/, 'and claims no channel came back: ' + JSON.stringify(r.line));
  assert.deepEqual(errors, []);
  console.log('PASS a refused channels write during import says so');
}).catch((e) => { console.error(e); process.exitCode = 1; });
