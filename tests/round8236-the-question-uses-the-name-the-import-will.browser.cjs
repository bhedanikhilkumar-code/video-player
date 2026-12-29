// Round 8236: the question compared a playlist against the raw name in the file, while the import compares against
// the name it cleans - runs of spaces collapsed, trimmed, capped at 40 characters. So "  Mix  " was promised and then
// skipped as already here, and a name past 40 characters was promised on every import for ever. The test covers both
// halves of cleanName: stray spaces, and a name longer than the cap.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const rows = [{ id: 'aaaaaaaaaaa', title: 'one' }, { id: 'bbbbbbbbbbb', title: 'two' }];
  // the device holds the cleaned names
  await p.evaluate((rows) => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Mix', items: rows }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  }, rows);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const base = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));

  const ask = async (file) => {
    await p.evaluate(() => { window.__pre8236 = null; window.vpConfirm = function (m) { window.__pre8236 = m; return Promise.resolve(false); }; });
    await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
    await p.waitForTimeout(2000);
    return p.evaluate(() => window.__pre8236);
  };

  // 1. stray spaces: the file's "  Mix  " is the device's "Mix", so nothing is promised for it
  const spaced = await ask(Object.assign({}, base, { playlists: [{ name: '  Mix  ', items: rows }, { name: 'Fresh 8236', items: [{ id: 'ccccccccccc', title: 'three' }] }] }));
  assert.ok(spaced, 'the question is asked for the playlist that is new');
  assert.match(spaced, /Playlists \+1/, 'only the genuinely new playlist is promised: ' + JSON.stringify(spaced));

  // 2. a name past 40 characters: the import stores it cut to 40, so the second import must promise nothing for it
  const longName = 'L' + 'o'.repeat(20) + 'n' + 'g'.repeat(25) + ' 8236';
  assert.ok(longName.length > 40, 'the name is longer than the cap: ' + longName.length);
  const longFile = Object.assign({}, base, { playlists: [{ name: longName, items: rows }] });
  await p.evaluate(() => { window.vpConfirm = function () { return Promise.resolve(true); }; });
  let loaded = p.waitForEvent('load').catch((e) => { throw new Error('round8236-the-question-uses-the-name-the-import-will: the page\'s load event never fired within its timeout - the state this guard reads below comes after that load, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.locator('#libImportFile').setInputFiles({ name: 'b1.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(longFile)) });
  await p.waitForTimeout(2500); await loaded; await p.waitForFunction(() => window.__vpMainOk325);
  const stored = await p.evaluate(() => {
    var raw = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]');
    var arr = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.list) ? raw.list : []);
    return arr.map(function (q) { return q && q.name; });
  });
  const cut = longName.slice(0, 40);
  assert.equal(stored.filter(function (n) { return n === cut; }).length, 1, 'the long name landed once, cut to the 40 the import keeps: ' + JSON.stringify({ cut, stored }));
  const second = await ask(longFile);
  assert.ok(!second || !/Playlists \+/.test(second), 'the same file again promises no playlist: ' + JSON.stringify(second));
  assert.deepEqual(errors, []);
  console.log('PASS the question compares the name the import will use, for stray spaces and for a name past the cap');
}).catch(e => { console.error(e); process.exitCode = 1; });
