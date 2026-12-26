// Round 11242: three lines describe one backup file - the export summary, Check backup on that file, and the restore
// line with the ledger behind it. Round 7664 pins that they count the same things, and it has been red on main since the
// practice-loop count was taken from what this import ADDED: a file whose loops the device already held, or a second
// pass, read 0 and the ledger never named them, while the export line and the check card both counted the file's three.
// Observable: a loops-only backup imported into a cleared device names the three loops in the result line and in the
// ledger kept behind it.
const fs = require('fs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    localStorage.setItem('vp-practice-loops.v1', JSON.stringify({
      aaaaaaaaaaa: [{ name: 'l1', a: 1, b: 4 }, { name: 'l2', a: 6, b: 9 }],
      bbbbbbbbbbb: [{ name: 'l3', a: 2, b: 3 }]
    }));
  });
  await boot();
  await p.waitForTimeout(900);
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click('#libExport')]);
  const bk = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  const inFile = Object.values(bk.practiceLoops || {}).reduce((n, a) => n + a.length, 0);
  assert.equal(inFile, 3, 'the file carries the three loops: ' + inFile);
  const exportLine = await p.evaluate(() => (document.getElementById('libBackupMsg') || {}).textContent || '');
  assert.match(exportLine, /Practice loops included: 3\./, 'and the export says so: ' + exportLine.slice(0, 200));
  // a clean device takes the file
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2000);
  await p.evaluate((text) => {
    const input = document.getElementById('libImportFile');
    const dt = new DataTransfer();
    dt.items.add(new File([text], 'backup.json', { type: 'application/json' }));
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, JSON.stringify(bk));
  await p.waitForTimeout(900);
  await p.evaluate(() => { const bg = document.getElementById('vpAskBg'); const b = bg && Array.from(bg.querySelectorAll('button')).find(x => (x.textContent || '').trim() === 'Import'); if (b) b.click(); });
  await p.waitForTimeout(3000);
  // the line kept for the reload is shown once and taken out of the record as it is shown (round 9413), so the sentence
  // is read off the page rather than out of the store
  let shown = '';
  for (let i = 0; i < 20 && !/Practice loops restored/.test(shown); i++) {
    shown = await p.evaluate(() => (document.getElementById('libBackupMsg') || {}).textContent || '');
    if (!/Practice loops restored/.test(shown)) await p.waitForTimeout(250);
  }
  const out = await p.evaluate(() => ({
    loops: Object.values(JSON.parse(localStorage.getItem('vp-practice-loops.v1') || '{}')).reduce((n, a) => n + a.length, 0),
    ledger: (JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null') || {}).text || ''
  }));
  assert.equal(out.loops, 3, 'the loops landed on the clean device: ' + out.loops);
  assert.match(out.ledger, /Practice loops restored: 3\./, 'and the ledger behind the line names them: ' + JSON.stringify(out.ledger.slice(0, 200)));
  assert.match(shown, /Practice loops restored: 3\./, 'and the sentence the reload shows names them: ' + JSON.stringify(shown.slice(0, 200)));
  assert.deepEqual(errors, []);
  console.log('PASS the restore names the practice loops the file carried');
}).catch(error => { console.error(error); process.exitCode = 1; });
