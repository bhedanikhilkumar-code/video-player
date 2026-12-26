// Round 8238: the check counted a file's channel rows raw, while the import takes one only when it has a name and a
// url and the file has not already named that channel. A file with a duplicate name or a row missing its url was
// checked as holding more channels than could arrive. The test checks a file with two usable channels, a duplicate
// of the first and a row with no url, then imports it and requires the store to hold the two.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const base = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  const file = Object.assign({}, base, { channels: [
    { n: 'Channel 8238 A', u: 'https://www.youtube.com/@a' },
    { n: 'Channel 8238 A', u: 'https://www.youtube.com/@a' },
    { n: 'Channel 8238 B', u: 'https://www.youtube.com/@b' },
    { n: 'Channel 8238 C' }
  ] });

  await p.locator('#libCheckFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
  await p.waitForFunction(() => { var m = document.getElementById('libBackupMsg'); return m && /Backup from/.test(m.textContent); }, null, { timeout: 8000 });
  const checked = await p.evaluate(() => document.getElementById('libBackupMsg').textContent);
  assert.match(checked, /Channels 2/, 'the check counts the channels the import can take: ' + JSON.stringify(checked));

  await p.evaluate(() => { window.vpConfirm = function () { return Promise.resolve(true); }; });
  const loaded = p.waitForEvent('load').catch((e) => { throw new Error('round8238-the-check-counts-only-channels-an-import-would-take: the page\'s load event never fired within its timeout - the state this guard reads below comes after that load, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
  await p.waitForTimeout(2500);
  await loaded; await p.waitForFunction(() => window.__vpMainOk325);
  const names = await p.evaluate(() => {
    var arr = JSON.parse(localStorage.getItem('vp-channels.v1') || localStorage.getItem('vp-chans.v1') || '[]');
    return (Array.isArray(arr) ? arr : []).map(function (c) { return c && c.n; });
  });
  assert.equal(names.filter(function (n) { return /8238/.test(String(n)); }).length, 2, 'and exactly those two land: ' + JSON.stringify(names));
  assert.deepEqual(errors, []);
  console.log('PASS the check counts only the channels an import would take');
}).catch(e => { console.error(e); process.exitCode = 1; });
