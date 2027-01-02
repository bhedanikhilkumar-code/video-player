// Round 17444 (w3-storage): a stats write the device refuses during import says so.
// Measured on the tip: an empty device, a file carrying {total:9, plays:9, videos:{...}}, with vp-stats.v1 refusing every
// write - the store stayed absent before and after a reload, and the line still said "One more kind of saved data restored."
// The store is read back now: when it does not hold the file's total the claim is dropped and the refusal is named the way
// the other refused stores name it. Control: with the write allowed the numbers land and the same clause is true.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const fs = require('fs');
  const FILE_STATS = { total: 9, plays: 9, videos: { dQw4w9WgXcQ: 9 }, days: {}, hours: {} };
  const seed = async () => {
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [], pls: [] }));
    });
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(900);
  };
  const runImport = async (refuse) => {
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click('#libExport')]);
    const bk = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    bk.stats = FILE_STATS;
    if (refuse) {
      await p.evaluate(() => {
        const real = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, v) {
          if (String(k) === 'vp-stats.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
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
    const store = await p.evaluate(() => localStorage.getItem('vp-stats.v1'));
    return { line, store };
  };

  // Control: the numbers the file carries land and the clause is true.
  await seed();
  let r = await runImport(false);
  const stored = JSON.parse(r.store || 'null');
  assert.ok(stored && stored.total === 9 && stored.plays === 9, 'the file stats land on the device: ' + String(r.store).slice(0, 160));
  assert.match(r.line, /One more kind of saved data restored|Watch stats|saved data/, 'and the clause names the data it brought: ' + JSON.stringify(r.line));

  // Refused: nothing is stored, no claim is made, and the refusal is named.
  await seed();
  r = await runImport(true);
  assert.equal(r.store, null, 'a refused stats write stores nothing: ' + String(r.store));
  assert.doesNotMatch(r.line, /One more kind of saved data restored/, 'and no kind of saved data is claimed over it: ' + JSON.stringify(r.line));
  assert.match(r.line, /Could not store the saved rows from that file|browser storage is full or blocked/, 'the line names the refusal: ' + JSON.stringify(r.line));
  assert.deepEqual(errors, []);
  console.log('PASS a refused stats write during import says so');
}).catch((e) => { console.error(e); process.exitCode = 1; });
