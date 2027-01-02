// Round 17395 (w3-storage): a restore-points write the device refuses during import says so.
// Measured on the tip: the points ride settings["vp-restorepoints.v1"] as a list of {ts, kind, d:{queue,favs,later,playlists}}.
// A file carrying one more point than the device, with the write allowed, lands the point and the line says "Restore points
// restored: 1". With vp-restorepoints.v1 refusing every write the store keeps exactly the points it had and the line says
// "Could not store the saved rows from that file - the browser refused the save." with no restore claim beside it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const fs = require('fs');
  const seed = async () => {
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [{ id: 'dQw4w9WgXcQ', title: 'Fav one', dur: 0, ts: 1 }], hist: [], later: [], pls: [] }));
    });
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(900);
  };
  const runImport = async (refuse) => {
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click('#libExport')]);
    const bk = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    bk.settings = bk.settings || {};
    const before = JSON.parse(await p.evaluate(() => localStorage.getItem('vp-restorepoints.v1') || '[]'));
    assert.ok(Array.isArray(before) && before.length === 1, 'the device holds one automatic point to start from: ' + JSON.stringify(before));
    assert.ok(before[0] && typeof before[0].ts === 'number' && before[0].d && Array.isArray(before[0].d.favs), 'the point carries its shape: ' + JSON.stringify(before[0]).slice(0, 200));
    assert.deepEqual(bk.settings['vp-restorepoints.v1'], before, 'the export carries the points the device holds');
    const pts = before.slice();
    pts.push({ ts: 1798761400000, kind: 'manual', d: { queue: [], favs: [{ id: 'dQw4w9WgXcQ', title: 'Fav one', dur: 0, ts: 1 }, { id: 'vid00000009', title: 'File fav', dur: 0, ts: 2 }], later: [], playlists: [] } });
    bk.settings['vp-restorepoints.v1'] = pts;
    if (refuse) {
      await p.evaluate(() => {
        const real = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, v) {
          if (String(k) === 'vp-restorepoints.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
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
    return { line, before, after: JSON.parse(await p.evaluate(() => localStorage.getItem('vp-restorepoints.v1') || '[]')) };
  };

  // Control: the point the file carries lands and is counted.
  await seed();
  let r = await runImport(false);
  assert.equal(r.after.length, 2, 'the file point lands on the device: ' + JSON.stringify(r.after).slice(0, 200));
  assert.match(r.line, /Restore points restored: 1/, 'and the line counts it: ' + JSON.stringify(r.line));

  // Refused: the device keeps exactly its own point and the line names the refusal.
  await seed();
  r = await runImport(true);
  assert.equal(r.after.length, 1, 'a refused write leaves the device its own point only: ' + JSON.stringify(r.after).slice(0, 200));
  assert.equal(r.after[0].kind, 'auto', 'and that point is the device\'s own automatic one: ' + JSON.stringify(r.after[0]).slice(0, 160));
  assert.match(r.line, /Could not store the saved rows from that file|browser storage is full or blocked/, 'the line names the refusal: ' + JSON.stringify(r.line));
  assert.doesNotMatch(r.line, /Restore points restored/, 'and claims no point came back: ' + JSON.stringify(r.line));
  assert.deepEqual(errors, []);
  console.log('PASS a refused restore-points write during import says so');
}).catch((e) => { console.error(e); process.exitCode = 1; });
