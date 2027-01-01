// Round 17537 (w3-storage): a timed note the import cannot read is not counted as restored.
// Measured on the tip: a file carrying one readable timed note and one with no text landed the readable row alone and the
// line said "Timestamped notes restored: 2." The section is cleaned by the store's own rule on the way in, the count reads
// what was kept, and the row it could not read is named in the "Not restored from the file" clause.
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
    for (let i = 0; i < 24; i++) {
      await p.waitForTimeout(250);
      const l = await p.evaluate(() => String((document.getElementById('libBackupMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim()).catch(() => '');
      if (l) line = l;
    }
    return { line, store: await p.evaluate(() => localStorage.getItem('vp-tnotes306.v1')) };
  };

  // One readable row beside one the store's own rule cannot read: the readable one lands, the other is named, and the
  // count says what the device kept.
  await seed();
  let r = await runImport((bk) => { bk.settings['vp-tnotes306.v1'] = { vid00000009: [{ t: 3, x: 'good tnote' }, { t: 9 }] }; });
  assert.deepEqual(JSON.parse(r.store || '{}'), { vid00000009: [{ t: 3, x: 'good tnote' }] }, 'the readable row lands and the other is not stored: ' + JSON.stringify(r.store));
  assert.match(r.line, /Timestamped notes restored: 1/, 'the count says what the device kept, not what the file carried: ' + JSON.stringify(r.line));
  assert.match(r.line, /Not restored from the file: [^.]*Timestamped notes 1/, 'and names the row it could not read: ' + JSON.stringify(r.line));

  // Control: a file whose rows all read names nothing and counts them.
  await seed();
  r = await runImport((bk) => { bk.settings['vp-tnotes306.v1'] = { vid00000009: [{ t: 3, x: 'good tnote' }] }; });
  assert.match(r.line, /Timestamped notes restored: 1/, 'a readable row still lands and is counted: ' + JSON.stringify(r.line));
  assert.doesNotMatch(r.line, /Not restored from the file: [^.]*Timestamped notes/, 'and nothing is named as lost when nothing was: ' + JSON.stringify(r.line));

  // A section with nothing readable changes nothing: the note the device already holds stays.
  await seed();
  await p.evaluate(() => localStorage.setItem('vp-tnotes306.v1', JSON.stringify({ vid00000009: [{ t: 7, x: 'held on the device' }] })));
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(800);
  r = await runImport((bk) => { bk.settings['vp-tnotes306.v1'] = { vid00000009: [{ t: 9 }] }; });
  assert.deepEqual(JSON.parse(r.store || '{}'), { vid00000009: [{ t: 7, x: 'held on the device' }] }, 'an unreadable section does not wipe the notes the device holds: ' + JSON.stringify(r.store));
  assert.match(r.line, /Not restored from the file: [^.]*Timestamped notes 1/, 'and says the row did not come back: ' + JSON.stringify(r.line));
  assert.doesNotMatch(r.line, /Timestamped notes restored: 1/, 'and claims nothing was restored: ' + JSON.stringify(r.line));
  assert.deepEqual(errors, []);
  console.log('PASS a timed note the import cannot read is not counted as restored');
}).catch((e) => { console.error(e); process.exitCode = 1; });
