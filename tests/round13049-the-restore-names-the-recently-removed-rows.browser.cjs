// Round NNNNN (w19): a Recently removed row that comes back from a backup is named in the restore sentence.
//
// The bin rides the backup (round 236 fix 1), and the import counts what it merged into binN3316. But the clause that
// names those rows was written with matters=false, and add7650 only prints a clause when matters is true - so the rows
// came back while the sentence said "One more kind of saved data restored." Rounds 8253 and 10155 fixed exactly this for
// the archive clause, which passes true for the same reason: a list a person builds is named on the card.
const assert = require('node:assert');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // a favourite removed an hour ago, in the shape the bin writes
  await p.evaluate(() => {
    const now = Date.now();
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-bin.v1', JSON.stringify([{ list: 'favs', at: now - 3600000, item: { id: 'binname0001', title: 'Removed one' } }]));
  });
  await boot();
  await p.waitForTimeout(900);

  const [dl] = await Promise.all([
    p.waitForEvent('download', { timeout: 20000 }),
    p.evaluate(() => document.querySelector('#libExport').click())
  ]);
  const text = fs.readFileSync(await dl.path(), 'utf8');
  const file = JSON.parse(text);
  assert.equal((file.bin || []).length, 1, 'the backup carries the removed row: ' + JSON.stringify(Object.keys(file)));

  // a new device: nothing of this library
  await p.evaluate(() => localStorage.clear());
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(600);
  await p.evaluate(() => { window.vpConfirm = async () => true; });
  const nav = p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 25000 }).catch(() => null);
  await p.locator('#libImportFile').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text, 'utf8') });
  await nav;
  assert.ok(await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).then(() => true).catch(() => false),
    'round13049-the-restore-names-the-recently-removed-rows: the app finished booting (window.__vpMainOk325) - the state this guard reads below is an '
    + 'unbooted page without it, and an unbooted page can satisfy the assertion for the wrong reason');
  await p.waitForTimeout(2000);

  const after = await p.evaluate(() => ({
    msg: (document.getElementById('libBackupMsg') || {}).textContent || '',
    bin: (JSON.parse(localStorage.getItem('vp-bin.v1') || '[]') || []).length
  }));
  assert.equal(after.bin, 1, 'the removed row is back in the bin: ' + JSON.stringify(after));
  assert.match(after.msg, /Recently removed restored: 1\./,
    'the restore names the removed row it brought back, rather than hiding it behind a count of kinds: ' + JSON.stringify(after.msg));
  console.log('PASS the restore names the recently removed rows it brings back');
}).catch((e) => { console.error(e); process.exitCode = 1; });
