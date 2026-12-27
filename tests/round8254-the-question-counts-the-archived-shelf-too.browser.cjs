// Round 8254: round 8253 made the restore line name the archived shelf, but Check backup never counted it - so the
// question asked about a file and the line that followed importing it described the same file differently, which is
// what round 7664 pins for the other per-file stores. The test asks Check backup about a file carrying a shelf and
// requires it to count the same rows the restore line then reports, then asks about a file without one and requires
// it to stay quiet.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const base = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  const shelved = [{ id: 'aaaaaaaaaaa', title: 'One' }, { id: 'bbbbbbbbbbb', title: 'Two' }];
  // a queue row so the import runs its normal path; the shelf rides in settings beside it
  const withShelf = (archive) => Object.assign({}, base, {
    queue: [{ id: 'ccccccccccc', title: 'q' }],
    settings: Object.assign({}, base.settings, archive ? { 'vp-archive388.v1': archive } : {})
  });
  const check = (file) => p.evaluate((f) => window.__vpCheckBackup(f), JSON.stringify(file));

  // 1. Check backup counts the shelf it would bring back
  const asked = await check(withShelf(shelved));
  assert.match(asked, /Archive 2/, 'Check backup counts the shelf: ' + JSON.stringify(asked));

  // 2. the restore line counts the same rows, so the two lines agree about one file
  await p.evaluate(() => { localStorage.removeItem('vp-archive388.v1'); localStorage.removeItem('vp-lastrestore.v1'); window.vpConfirm = function () { return Promise.resolve(true); }; });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(withShelf(shelved))) });
  await p.waitForTimeout(2500);
  const ledger = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null') || {}).text || '');
  assert.match(ledger, /Archive restored: 2/, 'the restore line counts the same two rows: ' + JSON.stringify(ledger));

  // 3. a file with no shelf is not described as carrying one
  await boot();
  const quiet = await check(withShelf(null));
  assert.doesNotMatch(quiet, /Archive/, 'a file without a shelf is not described as one: ' + JSON.stringify(quiet));
  assert.deepEqual(errors, []);
  console.log('PASS Check backup and the restore line count the archived shelf the same way, and stay quiet without one');
}).catch(e => { console.error(e); process.exitCode = 1; });
