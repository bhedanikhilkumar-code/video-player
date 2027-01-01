// Round 17399 (w3-storage): a tags write the device refuses during import says so.
// Measured on the tip: the video tags ride settings["vp-tags.v1"] as {videoId: [tag, ...]}. A file carrying one tag set the
// device has never seen, with the write allowed, lands the row and the line says "Video tags restored: 1". With vp-tags.v1
// refusing every write the store keeps exactly the tags it had and the line says "Could not store the saved rows from that
// file - the browser refused the save." with no tag count beside it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const fs = require('fs');
  const SEED = { dQw4w9WgXcQ: ['mine'] };
  const FILE = { vid00000009: ['filetag'] };
  const seed = async () => {
    await p.evaluate((s) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [], pls: [] }));
      localStorage.setItem('vp-tags.v1', JSON.stringify(s));
    }, SEED);
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(800);
  };
  const runImport = async (refuse) => {
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click('#libExport')]);
    const bk = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    bk.settings = bk.settings || {};
    assert.deepEqual(bk.settings['vp-tags.v1'], SEED, 'the export carries the tags the device holds: ' + JSON.stringify(bk.settings['vp-tags.v1']));
    bk.settings['vp-tags.v1'] = FILE;
    if (refuse) {
      await p.evaluate(() => {
        const real = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, v) {
          if (String(k) === 'vp-tags.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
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
    return { line, store: await p.evaluate(() => localStorage.getItem('vp-tags.v1')) };
  };

  // Control: the tag set the file carries lands and is counted.
  await seed();
  let r = await runImport(false);
  const allowed = JSON.parse(r.store || '{}');
  assert.deepEqual(allowed.vid00000009, ['filetag'], 'the file tag set lands on the device: ' + JSON.stringify(allowed));
  assert.match(r.line, /Video tags restored: 1/, 'and the line counts it: ' + JSON.stringify(r.line));

  // Refused: the device keeps exactly its own tags and the line names the refusal.
  await seed();
  r = await runImport(true);
  assert.deepEqual(JSON.parse(r.store || '{}'), SEED, 'a refused write leaves the tags exactly as they were: ' + JSON.stringify(r.store));
  assert.match(r.line, /Could not store the saved rows from that file|browser storage is full or blocked/, 'the line names the refusal: ' + JSON.stringify(r.line));
  assert.doesNotMatch(r.line, /Video tags restored/, 'and claims no tag came back: ' + JSON.stringify(r.line));
  assert.deepEqual(errors, []);
  console.log('PASS a refused tags write during import says so');
}).catch((e) => { console.error(e); process.exitCode = 1; });
