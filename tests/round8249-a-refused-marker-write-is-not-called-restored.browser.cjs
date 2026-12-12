// Round 8249: round 8248 made the deleted-chapters marker ride the backup, but wrote it with a bare
// localStorage.setItem. A device whose storage is full refuses that write silently, and the restore still said
// "Settings restored. Reloading to apply..." - so the person was told the marker came back, and the chapters they
// had deleted returned on the next play. The marker now writes through the same wrapper as every other settings
// key, and a refusal takes the restore line that already exists for a refused settings write.
const assert = require('node:assert/strict'), fs = require('node:fs');
const K = 'A.mp4|100|200';
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const base = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  const incoming = Object.assign({}, base, { settings: Object.assign({}, base.settings, { 'vp-chapters-embedded.v1': { [K]: 1 } }) });

  await p.evaluate(() => {
    localStorage.removeItem('vp-chapters-embedded.v1'); localStorage.removeItem('vp-lastrestore.v1');
    window.vpConfirm = null;
    // the device is full for this one store, the way a full quota refuses a single key
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-chapters-embedded.v1') throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
  });
  await p.evaluate(() => { window.__vpProbe8249 = 1; });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(incoming)) });
  await p.waitForFunction(() => document.getElementById('libBackupMsg').textContent.length > 0);
  await p.waitForTimeout(2500);
  const out = await p.evaluate(() => ({ msg: document.getElementById('libBackupMsg').textContent, alive: window.__vpProbe8249 === 1, stored: localStorage.getItem('vp-chapters-embedded.v1') }));
  assert.equal(out.stored, null, 'the refused write stored nothing: ' + JSON.stringify(out.stored));
  assert.equal(out.alive, true, 'a refused marker write must not reload the page: ' + out.msg);
  assert.doesNotMatch(out.msg, /Settings restored/, 'the card must not claim a settings restore it did not make: ' + out.msg);
  assert.match(out.msg, /storage is full or blocked/, 'the card must say the marker could not be saved: ' + out.msg);
  assert.deepEqual(errors, []);
  console.log('PASS a refused marker write is reported, not called a settings restore');
}).catch(e => { console.error(e); process.exitCode = 1; });
