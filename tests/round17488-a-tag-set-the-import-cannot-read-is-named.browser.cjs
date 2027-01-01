// Round 17488 (w3-storage): a tag set the import cannot read is named with what did not come back.
// Measured on the tip: a backup carrying {"dQw4w9WgXcQ":["ok"],"vid00000009":"not-an-array"} imported into a device with no
// tags landed the good set and dropped the other without a word - the line said only "Video tags restored: 1", while the same
// line itemises an offline link it could not read. The dropped set is named in that same clause now.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const fs = require('fs');
  const seed = async () => {
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [], pls: [] }));
    });
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(800);
  };
  const runImport = async (edit) => {
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click('#libExport')]);
    const bk = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    bk.settings = bk.settings || {};
    edit(bk);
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

  // A readable set beside one the cleaner cannot read: the good one lands, the other is named.
  await seed();
  let r = await runImport((bk) => { bk.settings['vp-tags.v1'] = { dQw4w9WgXcQ: ['ok'], vid00000009: 'not-an-array' }; });
  assert.deepEqual(JSON.parse(r.store || '{}'), { dQw4w9WgXcQ: ['ok'] }, 'the readable set lands and the other is not stored: ' + JSON.stringify(r.store));
  assert.match(r.line, /Video tags restored: 1/, 'the line counts the set that landed: ' + JSON.stringify(r.line));
  assert.match(r.line, /Not restored from the file: [^.]*Video tags 1/, 'and names the set it could not read, in the same clause as the other stores: ' + JSON.stringify(r.line));

  // Control: a file whose sets are all readable names nothing.
  await seed();
  r = await runImport((bk) => { bk.settings['vp-tags.v1'] = { dQw4w9WgXcQ: ['ok'] }; });
  assert.match(r.line, /Video tags restored: 1/, 'a readable set still lands and is counted: ' + JSON.stringify(r.line));
  assert.doesNotMatch(r.line, /Not restored from the file: [^.]*Video tags/, 'and nothing is named as lost when nothing was: ' + JSON.stringify(r.line));
  assert.deepEqual(errors, []);
  console.log('PASS a tag set the import cannot read is named');
}).catch((e) => { console.error(e); process.exitCode = 1; });
