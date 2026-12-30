// Round 8248: vp-chapters-embedded.v1 is the marker that remembers which files already had their embedded
// chapters imported (round 584). It rode no backup, so a restore from a backup brought back every chapter
// the user had deleted - the one thing a backup exists to prevent. The store is device-local on purpose for
// a fresh install, but a restore is not a fresh install: the marker has to travel with the rest.
// Both halves are asserted separately: the export carries the marker, and the import puts it back.
const assert = require('node:assert/strict'), fs = require('node:fs');
const K = 'A.mp4|100|200';
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const expand = async () => { if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click(); };
  await expand();

  // half one: the backup carries the marker
  await p.evaluate((k) => { localStorage.setItem('vp-chapters-embedded.v1', JSON.stringify({ [k]: 1 })); }, K);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const base = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  const carried = (base.settings || {})['vp-chapters-embedded.v1'];
  assert.ok(carried && carried[K] === 1, 'the export carries the deleted-chapters marker: ' + JSON.stringify(carried));

  // half two: the restore puts it back, so the tag reader does not re-import what was deleted
  await p.evaluate(() => { localStorage.removeItem('vp-chapters-embedded.v1'); localStorage.removeItem('vp-lastrestore.v1'); });
  const incoming = Object.assign({}, base, { settings: Object.assign({}, base.settings, { 'vp-chapters-embedded.v1': { [K]: 1 } }) });
  await p.evaluate(() => { window.vpConfirm = null; });
  const loaded = p.waitForEvent('load').catch((e) => { throw new Error('round8248-the-deleted-chapters-marker-rides-the-backup: the page\'s load event never fired within its timeout - the state this guard reads below comes after that load, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(incoming)) });
  await p.waitForTimeout(2500);
  await loaded; await p.waitForFunction(() => window.__vpMainOk325);
  const stored = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-chapters-embedded.v1') || 'null'); } catch (e) { return null; } });
  assert.ok(stored && stored[K] === 1, 'the restore keeps the marker, so a deleted chapter stays deleted: ' + JSON.stringify(stored));
  assert.deepEqual(errors, []);
  console.log('PASS the deleted-chapters marker rides the backup and comes back on a restore');
}).catch(e => { console.error(e); process.exitCode = 1; });
