// Round 17390 (w3-storage): a ratings write the device refuses during import says so.
// Measured on the tip: a backup carrying one rating for a video this device has no rating for, with vp-rate.v1 refusing
// every write, left the store empty and the line said nothing about it - it went on to "Settings restored." The same import
// with the write allowed puts the rating in the store and says "Ratings restored: 1". The refusal now counts into the same
// sentence the raw stores get: "Could not store the saved rows from that file - the browser refused the save."
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const fs = require('fs');
  const seed = async () => {
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [{ id: 'dQw4w9WgXcQ', title: 'Rated one', dur: 0, ts: 1 }], hist: [], later: [], pls: [] }));
      localStorage.setItem('vp-rate.v1', JSON.stringify({ dQw4w9WgXcQ: 4 }));
    });
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(800);
  };
  const runImport = async (refuse) => {
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click('#libExport')]);
    const bk = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    assert.deepEqual(bk.ratings, { dQw4w9WgXcQ: 4 }, 'the export carries the rating this device holds: ' + JSON.stringify(bk.ratings));
    bk.ratings = { vid00000009: 5 };
    await p.evaluate(() => localStorage.removeItem('vp-rate.v1'));
    if (refuse) {
      await p.evaluate(() => {
        const real = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, v) {
          if (String(k) === 'vp-rate.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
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
    return line;
  };

  // Control: the same import with the write allowed restores the rating and counts it.
  await seed();
  let line = await runImport(false);
  let store = await p.evaluate(() => localStorage.getItem('vp-rate.v1'));
  assert.equal(store, '{"vid00000009":5}', 'a rating the file carries lands on the device: ' + JSON.stringify(store));
  assert.match(line, /Ratings restored: 1/, 'and the line counts it: ' + JSON.stringify(line));

  // Refused: the store keeps nothing and the line names the refusal instead of moving on to "Settings restored".
  await seed();
  line = await runImport(true);
  store = await p.evaluate(() => localStorage.getItem('vp-rate.v1'));
  assert.equal(store, null, 'a refused ratings write leaves the store empty: ' + JSON.stringify(store));
  assert.match(line, /Could not store the saved rows from that file|browser storage is full or blocked/, 'the line names the refusal: ' + JSON.stringify(line));
  assert.doesNotMatch(line, /Ratings restored/, 'and claims no rating came back: ' + JSON.stringify(line));
  assert.deepEqual(errors, []);
  console.log('PASS a refused ratings write during import says so');
}).catch((e) => { console.error(e); process.exitCode = 1; });
