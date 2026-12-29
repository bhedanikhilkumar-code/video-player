// Round PENDING (worker 19), driven: a store the app could not read is kept as vp-corrupt-<store> and is the only copy of that
// data. A backup does not carry it and its notIncluded sentence named only the offline shelf files, so the file read as complete.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const exportBackup = async (seed) => {
    await p.evaluate((s) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [{ id: 'ffffffffff1', title: 'F1' }], later: [], queue: [], qcur: null }));
      if (s) localStorage.setItem('vp-notes.v1', '{"vvvvvvvvvv1":"a note that got trunca');
    }, seed);
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(700);
    const [dl] = await Promise.all([
      p.waitForEvent('download', { timeout: 15000 }),
      p.evaluate(() => document.querySelector('#libExport').click())
    ]);
    return JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  };

  const damaged = await exportBackup(true);
  assert.match(String(damaged.notIncluded), /vp-corrupt-/, 'the backup says recovered copies are not in it: ' + String(damaged.notIncluded).slice(-160));
  assert.match(String(damaged.notIncluded), /Recovered copies/, 'and says it in words a reader can act on: ' + String(damaged.notIncluded).slice(-160));

  const clean = await exportBackup(false);
  assert.doesNotMatch(String(clean.notIncluded), /Recovered copies/, 'a backup from a device with no recovered copies says nothing about them: ' + String(clean.notIncluded).slice(-120));
  console.log('PASS the backup names the recovered copies it leaves out');
}).catch((e) => { console.error(e); process.exitCode = 1; });
