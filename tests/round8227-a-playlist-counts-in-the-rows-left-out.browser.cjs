// Round 8227: the import reads five places that hold id rows - queue, favourites, Watch later, history and the
// items inside each playlist - and drops an unreadable row in all five the same way. The count that names those
// rows looked at four, so a playlist could lose rows while the question, the restore line and the check all said
// nothing was left out. This test puts two unreadable rows inside a playlist and requires all three surfaces to
// count them, and the playlist that lands to hold the two readable ones.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const base = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  const file = Object.assign({}, base, {
    queue: [{ id: 'aaaaaaaaaaa', title: 'kept' }],
    playlists: [{ name: 'Mix 8227', items: [{ id: 'bbbbbbbbbbb', title: 'kept in list' }, { id: 'short', title: 'bad id' }, { title: 'no id' }, { id: 'ccccccccccc', title: 'kept too' }] }]
  });
  const body = Buffer.from(JSON.stringify(file));

  // 1. the check, before any decision
  await p.locator('#libCheckFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: body });
  await p.waitForFunction(() => { var m = document.getElementById('libBackupMsg'); return m && /Backup from/.test(m.textContent); }, null, { timeout: 8000 });
  const checked = await p.evaluate(() => document.getElementById('libBackupMsg').textContent);
  assert.match(checked, /Left out saved rows it could not read: 2/, 'the check counts the two playlist rows it cannot read: ' + JSON.stringify(checked));

  // 2. the question
  await p.evaluate(() => { window.__pre8227 = null; window.vpConfirm = function (m) { window.__pre8227 = m; return Promise.resolve(false); }; });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: body });
  await p.waitForFunction(() => window.__pre8227, null, { timeout: 8000 });
  const question = await p.evaluate(() => window.__pre8227);
  assert.match(question, /Left out saved rows it could not read: 2/, 'the question counts them too: ' + JSON.stringify(question));

  // 3. the import itself: two readable rows land, two do not
  await p.evaluate(() => { localStorage.removeItem('vp-lastrestore.v1'); window.vpConfirm = function () { return Promise.resolve(true); }; });
  const loaded = p.waitForEvent('load').catch((e) => { throw new Error('round8227-a-playlist-counts-in-the-rows-left-out: the page\'s load event never fired within its timeout - the state this guard reads below comes after that load, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: body });
  await p.waitForTimeout(2500);
  const ledger = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null') || {}).text || '');
  assert.match(ledger, /Left out saved rows it could not read: 2/, 'the restore line counts them: ' + JSON.stringify(ledger));
  await loaded; await p.waitForFunction(() => window.__vpMainOk325);
  const list = await p.evaluate(() => {
    var raw = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]');
    var arr = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.list) ? raw.list : []);
    var one = arr.filter(function (q) { return q && q.name === 'Mix 8227'; })[0];
    return one ? one.items.map(function (it) { return it.id; }) : null;
  });
  assert.deepEqual(list, ['bbbbbbbbbbb', 'ccccccccccc'], 'the playlist keeps the two readable rows: ' + JSON.stringify(list));
  assert.deepEqual(errors, []);
  console.log('PASS a playlist counts in the rows a restore has to leave out');
}).catch(e => { console.error(e); process.exitCode = 1; });
