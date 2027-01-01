// Round 8239: the check counted a file's Recently removed rows raw, while the import's merge takes one only when it
// names a real video, belongs to favourites or Watch later, carries a numeric date, and is inside the bin's 30-day
// window. A row from two months ago, or a row with no video, made the check promise more of the bin than could
// arrive. The test checks a file with two usable rows and two the merge refuses, then imports it and counts what
// the bin actually holds.
// Note on the 30-day window: it is the only rule in this sentence that depends on today rather than on the file, so
// this count changes with the calendar where the others do not. That is correct - the import refuses an old row and
// the check must say what the import would do - and the check runs on the device that would do the import, which is
// the only place that answer exists.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const base = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  const now = Date.now();
  const file = Object.assign({}, base, { bin: [
    { list: 'favs', at: now - 86400000, item: { id: 'aaaaaaaaaaa', title: 'one' } },
    { list: 'later', at: now - 2 * 86400000, item: { id: 'bbbbbbbbbbb', title: 'two' } },
    { list: 'favs', at: now - 86400000, item: { id: 'short', title: 'bad id' } },
    { list: 'favs', at: now - 60 * 86400000, item: { id: 'ccccccccccc', title: 'too old for the bin' } }
  ] });

  await p.locator('#libCheckFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
  await p.waitForFunction(() => { var m = document.getElementById('libBackupMsg'); return m && /Backup from/.test(m.textContent); }, null, { timeout: 8000 });
  const checked = await p.evaluate(() => document.getElementById('libBackupMsg').textContent);
  assert.match(checked, /Recently removed 2/, 'the check counts the rows the bin would take: ' + JSON.stringify(checked));

  await p.evaluate(() => { window.vpConfirm = function () { return Promise.resolve(true); }; });
  const loaded = p.waitForEvent('load').catch((e) => { throw new Error('round8239-the-check-counts-only-bin-rows-an-import-would-take: the page\'s load event never fired within its timeout - the state this guard reads below comes after that load, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
  await p.waitForTimeout(2500);
  await loaded; await p.waitForFunction(() => window.__vpMainOk325);
  const ids = await p.evaluate(() => {
    var arr = JSON.parse(localStorage.getItem('vp-bin.v1') || '[]');
    return (Array.isArray(arr) ? arr : []).map(function (b) { return b && b.item && b.item.id; });
  });
  assert.equal(ids.filter(function (id) { return id === 'aaaaaaaaaaa' || id === 'bbbbbbbbbbb'; }).length, 2, 'both usable rows land: ' + JSON.stringify(ids));
  assert.ok(ids.indexOf('ccccccccccc') < 0, 'the row past the 30-day window does not: ' + JSON.stringify(ids));
  assert.deepEqual(errors, []);
  console.log('PASS the check counts only the bin rows an import would take');
}).catch(e => { console.error(e); process.exitCode = 1; });
