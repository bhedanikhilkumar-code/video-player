// Round 8855: the remembered-video store is keyed by the video id, and the import has skipped a key that is not one
// since round 7642 - but the export wrote the store whole and both count lines counted its raw keys. An entry under a
// key no reader can address therefore rode the backup and was counted by the export line and the Check card, while the
// import would drop it. The property this test holds: the file carries only remembered videos a reader could open, and
// the line that counts them counts the same ones, and so does the Check card.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const GOOD = 'aaaaaaaaaaa';
  await boot();
  await p.evaluate((id) => {
    const store = {};
    store[id] = { speed: 1.5 };
    store['short'] = { speed: 1.2 };
    store[''] = { vol: 40 };
    localStorage.setItem('vp-vmem.v1', JSON.stringify(store));
  }, GOOD);
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  await p.waitForTimeout(400);
  const file = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  const keys = Object.keys((file.settings && file.settings.vmem) || {});
  const msg = await p.evaluate(() => (document.getElementById('libBackupMsg') || {}).textContent || '');
  assert.deepEqual(keys, [GOOD], 'the file carries only the remembered video a reader could open: ' + JSON.stringify(keys));
  assert.match(msg, /Per-file memories included: 1\./, 'and the line counts that one: ' + JSON.stringify(msg));

  // the Check card asks the same rule about a file an older build could have written
  const old = JSON.parse(JSON.stringify(file));
  old.settings.vmem = {};
  old.settings.vmem[GOOD] = { speed: 1.5 };
  old.settings.vmem['short'] = { speed: 1.2 };
  old.settings.vmem[''] = { vol: 40 };
  const summary = await p.evaluate((t) => window.__vpCheckBackup(t), JSON.stringify(old));
  assert.match(summary, /Per-file memories 1/, 'the Check card counts the one that would import: ' + JSON.stringify(summary));

  assert.deepEqual(errors, []);
  console.log('PASS a backup carries only remembered videos a reader can open, and both lines count the same ones');
}).catch(e => { console.error(e); process.exitCode = 1; });
