// Round 8237: the check counted a file's download rows raw, while the import runs each one through __dlHistClean and
// drops a row with no url. So a file could be checked as "Downloads 3" when only two could ever arrive - the same
// defect round 8226 closed for the four lists, one store over. The test checks a file with two usable download rows
// and one with no url, then imports it and requires the store to hold the two.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const base = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  const file = Object.assign({}, base, { dlHistory: [
    { url: 'https://example.test/one.mp4', title: 'one', t: 100 },
    { url: 'https://example.test/two.mp4', title: 'two', t: 200 },
    { title: 'no url at all', t: 300 }
  ] });

  await p.locator('#libCheckFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
  await p.waitForFunction(() => { var m = document.getElementById('libBackupMsg'); return m && /Backup from/.test(m.textContent); }, null, { timeout: 8000 });
  const checked = await p.evaluate(() => document.getElementById('libBackupMsg').textContent);
  assert.match(checked, /Downloads 2/, 'the check counts the downloads the import can take: ' + JSON.stringify(checked));

  await p.evaluate(() => { window.vpConfirm = function () { return Promise.resolve(true); }; });
  const loaded = p.waitForEvent('load').catch((e) => { throw new Error('round8237-the-check-counts-only-downloads-an-import-would-take: the page\'s load event never fired within its timeout - the state this guard reads below comes after that load, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
  await p.waitForTimeout(2500);
  await loaded; await p.waitForFunction(() => window.__vpMainOk325);
  const urls = await p.evaluate(() => {
    var arr = JSON.parse(localStorage.getItem('vp-dl-hist') || '[]');
    return (Array.isArray(arr) ? arr : []).map(function (x) { return x && x.url; });
  });
  assert.equal(urls.filter(function (u) { return /example\.test/.test(String(u)); }).length, 2, 'and the import stores exactly those two: ' + JSON.stringify(urls));
  assert.deepEqual(errors, []);
  console.log('PASS the check counts only the downloads an import would take');
}).catch(e => { console.error(e); process.exitCode = 1; });
