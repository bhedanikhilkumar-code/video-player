// Round 8253: the archived shelf rides the backup and comes back on a restore, but the restore line never named it -
// chapters, tags, palette picks, restore points and offline links all are counted and named (rounds 7642-7648), so a
// restore that brought back a shelf of videos said nothing about it. It is counted with its siblings now, so the
// ledger the storage card shows names it. The test imports a backup carrying two shelved videos and requires the
// ledger to name them, then imports one without the shelf and requires it not to.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const base = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  const restore = async (archive) => {
    await p.evaluate(() => { localStorage.removeItem('vp-archive388.v1'); localStorage.removeItem('vp-lastrestore.v1'); window.vpConfirm = null; });
    const incoming = Object.assign({}, base, { settings: Object.assign({}, base.settings, archive ? { 'vp-archive388.v1': archive } : {}) });
    await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(incoming)) });
    await p.waitForFunction(() => document.getElementById('libBackupMsg').textContent.length > 0);
    // the per-file stores are named in the ledger the storage card shows (round 7654), and counted on the line
    await p.waitForTimeout(2500);
    return p.evaluate(() => (JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null') || {}).text || '');
  };

  // 1. two shelved videos come back, and the line says so
  const shelved = [{ id: 'aaaaaaaaaaa', title: 'One' }, { id: 'bbbbbbbbbbb', title: 'Two' }];
  const named = await restore(shelved);
  assert.match(named, /Archive restored: 2/, 'the restore names the archived shelf it brought back: ' + JSON.stringify(named));

  // 2. a backup with no shelf must not claim one
  await boot();
  const quiet = await restore(null);
  assert.doesNotMatch(quiet, /Archive restored/, 'a backup without a shelf does not name one: ' + JSON.stringify(quiet));
  assert.deepEqual(errors, []);
  console.log('PASS the restore line names the archived shelf, and only when one came back');
}).catch(e => { console.error(e); process.exitCode = 1; });
