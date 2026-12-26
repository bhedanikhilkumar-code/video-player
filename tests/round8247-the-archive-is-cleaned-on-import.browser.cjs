// Round 8247: the archived shelf rode the backup's raw-key path, so a row the shelf cannot show landed in the store and
// stayed there until the next archive action rewrote it. The shelf filters on load, so it showed fewer entries than the
// store held, and the storage card counted rows nobody could see - the same shape round 8220 closed for chapters.
// The test imports a backup whose shelf holds two usable entries and two rows no reader can show, and requires the
// store to hold only the two.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const base = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  const settings = Object.assign({}, base.settings, { 'vp-archive388.v1': [
    { id: 'aaaaaaaaaaa', title: 'kept one', archTs: Date.now() },
    { id: 'bbbbbbbbbbb', title: 'kept two', archTs: Date.now() - 1000 },
    { id: 'short', title: 'bad id', archTs: Date.now() },
    { title: 'no id at all', archTs: Date.now() }
  ] });
  const file = Object.assign({}, base, { settings });

  await p.evaluate(() => { window.vpConfirm = function () { return Promise.resolve(true); }; });
  const loaded = p.waitForEvent('load').catch((e) => { throw new Error('round8247-the-archive-is-cleaned-on-import: the page\'s load event never fired within its timeout - the state this guard reads below comes after that load, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
  await p.waitForTimeout(2500);
  await loaded; await p.waitForFunction(() => window.__vpMainOk325);
  const ids = await p.evaluate(() => {
    var raw = JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]');
    return (Array.isArray(raw) ? raw : []).map(function (x) { return x && x.id; });
  });
  assert.deepEqual(ids, ['aaaaaaaaaaa', 'bbbbbbbbbbb'], 'the store holds only the two the shelf can show: ' + JSON.stringify(ids));
  assert.deepEqual(errors, []);
  console.log('PASS the archived shelf is cleaned on import with the rule its own load uses');
}).catch(e => { console.error(e); process.exitCode = 1; });
