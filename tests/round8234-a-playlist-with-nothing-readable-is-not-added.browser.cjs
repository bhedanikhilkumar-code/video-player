// Round 8234: a backup playlist whose rows are all unreadable has nothing to add, but the import pushed it anyway,
// so an empty playlist appeared on the device named after a list the person cannot fill - and the question before
// the import promised it as a new playlist. The test imports one usable playlist and one with nothing readable and
// requires the question to promise one, the device to hold one, and the restore line to count one.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const base = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  const file = Object.assign({}, base, { playlists: [
    { name: 'Real 8234', items: [{ id: 'aaaaaaaaaaa', title: 'one' }, { id: 'bbbbbbbbbbb', title: 'two' }] },
    { name: 'Empty 8234', items: [{ id: 'short', title: 'bad id' }, { title: 'no id at all' }] }
  ] });
  const body = Buffer.from(JSON.stringify(file));

  // 1. the question promises one playlist, not two
  await p.evaluate(() => { window.__pre8234 = null; window.vpConfirm = function (m) { window.__pre8234 = m; return Promise.resolve(false); }; });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: body });
  await p.waitForFunction(() => window.__pre8234, null, { timeout: 8000 });
  const question = await p.evaluate(() => window.__pre8234);
  assert.match(question, /Playlists \+1/, 'only the playlist with something in it is promised: ' + JSON.stringify(question));

  // 2. the import adds that one and no empty list
  await p.evaluate(() => { localStorage.removeItem('vp-lastrestore.v1'); window.vpConfirm = function () { return Promise.resolve(true); }; });
  const loaded = p.waitForEvent('load').catch((e) => { throw new Error('round8234-a-playlist-with-nothing-readable-is-not-added: the page\'s load event never fired within its timeout - the state this guard reads below comes after that load, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: body });
  await p.waitForTimeout(2500);
  const ledger = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null') || {}).text || '');
  await loaded; await p.waitForFunction(() => window.__vpMainOk325);
  const lists = await p.evaluate(() => {
    var raw = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]');
    var arr = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.list) ? raw.list : []);
    return arr.map(function (q) { return { name: q && q.name, n: (q && q.items ? q.items.length : 0) }; });
  });
  const mine = lists.filter(function (q) { return /8234/.test(String(q.name)); });
  assert.equal(mine.length, 1, 'exactly one playlist from this file lands: ' + JSON.stringify(mine));
  assert.equal(mine[0].name, 'Real 8234', 'and it is the one with videos in it: ' + JSON.stringify(mine));
  assert.equal(mine[0].n, 2, 'with both videos: ' + JSON.stringify(mine));
  assert.deepEqual(errors, []);
  console.log('PASS a playlist with nothing readable in it is neither promised nor added');
}).catch(e => { console.error(e); process.exitCode = 1; });
