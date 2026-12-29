// The export summary has named the practice loops since round 407 ("Practice loops
// included: N"), but the import result never mentioned them: restore a backup whose only
// saved content is practice loops and the result read "Imported 0 queued, 0 favourites and
// 0 playlists." with no sign the loops came back - the same gap round 3316 closed for the
// Recently removed bin and round 526 for Watch later.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const loops = { abcdefghijk: [{ name: 'Chorus', a: 10, b: 20 }] };
  await p.evaluate(l => { localStorage.setItem('vp-practice-loops.v1', JSON.stringify(l)); localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] })); }, loops);
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [download] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const saved = await p.evaluate(() => document.getElementById('libBackupMsg').textContent);
  assert.match(saved, /Practice loops included: 1/, 'the export summary names the loops: ' + saved);
  const data = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  await p.evaluate(() => { localStorage.removeItem('vp-practice-loops.v1'); });
  await boot();
  const loaded = p.waitForEvent('load').catch((e) => { throw new Error('round3317-practice-loops-restore-count: the page\'s load event never fired within its timeout - the state this guard reads below comes after that load, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.locator('#libImportFile').setInputFiles({ name: 'loops.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  // Round 7650: the restore line names what a person would miss and counts the rest, so this store is named
  // in the ledger kept on the device rather than in the line itself.
  await p.waitForTimeout(2200);
  const msg = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null') || {}).text || '');
  assert.match(msg, /Practice loops restored: 1/, 'the import result names the practice loops: ' + msg);
  await loaded; await p.waitForFunction(() => window.__vpMainOk325);
  const back = await p.evaluate(() => localStorage.getItem('vp-practice-loops.v1') || '');
  assert.match(back, /Chorus/, 'the loop is on the device: ' + back);
  assert.deepEqual(errors, []);
  console.log('PASS the practice loops are named in the import result');
}).catch(e => { console.error(e); process.exitCode = 1; });
