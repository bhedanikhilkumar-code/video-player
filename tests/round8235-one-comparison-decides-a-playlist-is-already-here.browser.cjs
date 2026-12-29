// Round 8235: "is this playlist already here" was written three times - in the import's push path, in the question
// before an import, and in the count of videos the cap would drop. This pins it to one comparison: the source holds
// one definition and every call site asks it, and behaviourally a playlist the device already has is neither
// promised by the question nor added by the import, on the same file.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  // the device already holds this playlist
  await p.evaluate(() => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Mix 8235', items: [{ id: 'aaaaaaaaaaa', title: 'one' }, { id: 'bbbbbbbbbbb', title: 'two' }] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const base = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  const same = { name: 'Mix 8235', items: [{ id: 'aaaaaaaaaaa', title: 'one' }, { id: 'bbbbbbbbbbb', title: 'two' }] };
  const fresh = { name: 'Fresh 8235', items: [{ id: 'ccccccccccc', title: 'three' }] };
  const body = Buffer.from(JSON.stringify(Object.assign({}, base, { playlists: [same, fresh] })));

  // the question promises only the one that is not here yet
  await p.evaluate(() => { window.__pre8235 = null; window.vpConfirm = function (m) { window.__pre8235 = m; return Promise.resolve(false); }; });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: body });
  await p.waitForFunction(() => window.__pre8235, null, { timeout: 8000 });
  const question = await p.evaluate(() => window.__pre8235);
  assert.match(question, /Playlists \+1/, 'the playlist already here is not promised again: ' + JSON.stringify(question));

  // and the import adds only that one
  await p.evaluate(() => { window.vpConfirm = function () { return Promise.resolve(true); }; });
  const loaded = p.waitForEvent('load').catch((e) => { throw new Error('round8235-one-comparison-decides-a-playlist-is-already-here: the page\'s load event never fired within its timeout - the state this guard reads below comes after that load, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: body });
  await p.waitForTimeout(2500);
  await loaded; await p.waitForFunction(() => window.__vpMainOk325);
  const names = await p.evaluate(() => {
    var raw = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]');
    var arr = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.list) ? raw.list : []);
    return arr.map(function (q) { return q && q.name; });
  });
  assert.equal(names.filter(function (n) { return n === 'Mix 8235'; }).length, 1, 'no second copy of the playlist already here: ' + JSON.stringify(names));
  assert.ok(names.indexOf('Fresh 8235') >= 0, 'the new one landed: ' + JSON.stringify(names));

  // one definition, asked everywhere
  const src = require('./page-source.cjs')();
  assert.equal((src.match(/function plAlreadyHere8235\(/g) || []).length, 1, 'the comparison is defined once');
  assert.equal((src.match(/plAlreadyHere8235\(/g) || []).length, 4, 'and asked by all three call sites (definition plus three calls): ' + (src.match(/plAlreadyHere8235\(/g) || []).length);
  assert.equal((src.match(/q\.items\.every\(function \(it, ix\) \{ return it\.id === /g) || []).length, 1, 'no copy of the comparison is left inline');
  assert.deepEqual(errors, []);
  console.log('PASS one comparison decides a playlist is already here, asked by the question, the import and the cap count');
}).catch(e => { console.error(e); process.exitCode = 1; });
