// The Recently removed bin rides the backup, but neither the export summary nor the import
// result named it: a backup holding only bin rows read "Imported 0 queued, 0 favourites and
// 0 playlists." The same gap round 526 closed for Watch later.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = [{ list: 'favs', at: Date.now() - 1000, item: { id: 'abcdefghijk', title: 'Parked fav' } }];
  await p.evaluate(s => { localStorage.setItem('vp-bin.v1', JSON.stringify(s)); localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] })); }, seed);
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [download] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const saved = await p.evaluate(() => document.getElementById('libBackupMsg').textContent);
  assert.match(saved, /Recently removed included: 1/, 'the export summary names the bin rows: ' + saved);
  const data = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  await p.evaluate(() => { localStorage.removeItem('vp-bin.v1'); });
  await boot();
  const loaded = p.waitForEvent('load');
  await p.locator('#libImportFile').setInputFiles({ name: 'bin.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  // A bin-only backup imports straight away and then reloads to apply, so read the result first.
  await p.waitForTimeout(2200);
  // Round 7650: the restore line names what a person would miss and counts the rest, so the bin row is named in
  // the ledger kept on the device rather than in the line itself.
  const msg = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null') || {}).text || '');
  assert.match(msg, /Recently removed restored: 1/, 'the restore ledger names the bin rows: ' + msg);
  await loaded; await p.waitForFunction(() => window.__vpMainOk325);
  assert.deepEqual(errors, []);
  console.log('PASS the bin rows are named in the export summary and in the import result');
}).catch(e => { console.error(e); process.exitCode = 1; });
