// Round 11251: a backup carrying only rows no reader can use was answered with "Nothing new to import - use a backup
// file made by this app." The file IS one of this app's own backups; the sentence describes a condition the code never
// checked, because the branch that picks it tests the cap counters (`refused10113`) and not the rows the merges refused
// as unreadable (`badRows8223`). The clause after it named those rows, so the line contradicted itself in one breath.
// Observable: the same damaged file must not be called someone else's, and must say the rows could not be read.
const fs = require('fs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'good0000001', title: 'ok' }], favs: [], hist: [], later: [] }));
  });
  await boot();
  await p.waitForTimeout(900);
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click('#libExport')]);
  const bk = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  const bad = { id: 'abc', title: 'damaged row' };
  bk.queue = [bad, bad]; bk.favourites = [bad]; bk.later = [bad]; bk.history = [bad];
  bk.playlists = []; bk.notes = {}; bk.moments = {}; bk.bin = [];
  delete bk.settings;
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1500);
  await p.evaluate((text) => {
    const input = document.getElementById('libImportFile');
    const dt = new DataTransfer(); dt.items.add(new File([text], 'b.json', { type: 'application/json' }));
    input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true }));
  }, JSON.stringify(bk));
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const bg = document.getElementById('vpAskBg'); const b = bg && Array.from(bg.querySelectorAll('button')).find(x => (x.textContent || '').trim() === 'Import'); if (b) b.click(); });
  await p.waitForTimeout(2500);
  const msg = await p.evaluate(() => (document.getElementById('libBackupMsg') || {}).textContent.replace(/\s+/g, ' ').trim());
  const landed = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length);
  assert.equal(landed, 0, 'no damaged row landed: ' + landed);
  assert.match(msg, /Left out saved rows it could not read: 5\./, 'the rows are counted: ' + msg);
  assert.doesNotMatch(msg, /use a backup file made by this app/, 'and the file is not called someone else\'s: ' + msg);
  assert.match(msg, /the rows it carried could not be read/, 'it says what was wrong with them: ' + msg);
  assert.deepEqual(errors, []);
  console.log('PASS a damaged backup is not called someone else\'s file');
}).catch(error => { console.error(error); process.exitCode = 1; });
