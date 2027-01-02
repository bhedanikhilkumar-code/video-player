// Round 8229: the check counted every row in the backup's playlist list, while the import only takes a playlist
// with a text name and a list of items - anything else is skipped before a single row is read. So a file could be
// checked as "Playlists 2" when only one of them could ever arrive. The test checks a file with one usable playlist
// and three the import refuses (no name text, no items, a bare string) and requires "Playlists 1".
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const base = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  const file = Object.assign({}, base, {
    playlists: [
      { name: 'Usable 8229', items: [{ id: 'aaaaaaaaaaa', title: 'one' }] },
      { name: 123, items: [{ id: 'bbbbbbbbbbb', title: 'no text name' }] },
      { name: 'No items 8229' },
      'not a playlist'
    ]
  });

  await p.locator('#libCheckFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
  await p.waitForFunction(() => { var m = document.getElementById('libBackupMsg'); return m && /Backup from/.test(m.textContent); }, null, { timeout: 8000 });
  const checked = await p.evaluate(() => document.getElementById('libBackupMsg').textContent);
  assert.match(checked, /Playlists 1/, 'the check counts the one playlist the import would take: ' + JSON.stringify(checked));

  // and the import agrees: the same file adds exactly one playlist
  await p.evaluate(() => { window.vpConfirm = function () { return Promise.resolve(true); }; });
  const loaded = p.waitForEvent('load').catch((e) => { throw new Error('round8229-check-counts-only-the-playlists-an-import-would-take: the page\'s load event never fired within its timeout - the state this guard reads below comes after that load, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
  await p.waitForTimeout(2500);
  await loaded; await p.waitForFunction(() => window.__vpMainOk325);
  const names = await p.evaluate(() => {
    var raw = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]');
    var arr = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.list) ? raw.list : []);
    return arr.map(function (q) { return q && q.name; });
  });
  assert.ok(names.indexOf('Usable 8229') >= 0, 'the usable playlist landed: ' + JSON.stringify(names));
  assert.equal(names.filter(function (n) { return /8229/.test(String(n)); }).length, 1, 'and nothing else did: ' + JSON.stringify(names));
  assert.deepEqual(errors, []);
  console.log('PASS the check counts only the playlists an import would take');
}).catch(e => { console.error(e); process.exitCode = 1; });
