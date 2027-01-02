// Round 8233: the import lets a history row marked keep past the cap, but the preview counted every history row
// against the cap. A device at its cap was told "History +0" and then received the kept rows - and the refused
// count added in round 8232 claimed those kept rows were refused, which the import would contradict the moment it
// ran. The test fills history to its cap, asks about a file with two kept rows and two plain ones, and requires
// the question to promise the two kept rows and to refuse only the two plain ones.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const cap = await p.evaluate(() => window.__vpHistCapMax());
  await p.evaluate((cap) => {
    var h = []; for (var i = 0; i < cap; i++) h.push({ id: 'hist' + String(i).padStart(7, '0'), title: 'h' + i });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: h }));
  }, cap);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const base = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  const filled = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist || []).length);
  assert.equal(filled, cap, 'history is at its cap before the import: ' + filled);

  const file = Object.assign({}, base, { history: [
    { id: 'keepaaaaaaa', title: 'kept one', keep320: true },
    { id: 'keepbbbbbbb', title: 'kept two', keep320: true },
    { id: 'plainaaaaaa', title: 'plain one' },
    { id: 'plainbbbbbb', title: 'plain two' }
  ] });
  await p.evaluate(() => { window.__pre8233 = null; window.vpConfirm = function (m) { window.__pre8233 = m; return Promise.resolve(false); }; });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
  await p.waitForTimeout(2500);
  const question = await p.evaluate(() => window.__pre8233);
  assert.ok(question, 'the question was asked');
  assert.match(question, /History \+2/, 'the question promises the two kept rows: ' + JSON.stringify(question));
  assert.match(question, /Not added because history is full at (\d+): 2\./, 'and refuses only the two plain ones: ' + JSON.stringify(question));

  // the import agrees: the two kept rows arrive, the two plain ones do not
  await p.evaluate(() => { window.vpConfirm = function () { return Promise.resolve(true); }; });
  const loaded = p.waitForEvent('load').catch((e) => { throw new Error('round8233-a-kept-history-row-is-not-counted-as-refused: the page\'s load event never fired within its timeout - the state this guard reads below comes after that load, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
  await p.waitForTimeout(2500);
  await loaded; await p.waitForFunction(() => window.__vpMainOk325);
  const ids = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist || []).map(function (x) { return x.id; }));
  assert.ok(ids.indexOf('keepaaaaaaa') >= 0 && ids.indexOf('keepbbbbbbb') >= 0, 'both kept rows are in history: ' + JSON.stringify(ids.slice(0, 6)));
  assert.ok(ids.indexOf('plainaaaaaa') < 0 && ids.indexOf('plainbbbbbb') < 0, 'and neither plain row is: ' + JSON.stringify(ids.slice(0, 6)));
  assert.deepEqual(errors, []);
  console.log('PASS a kept history row is promised and arrives, and is not counted as refused');
}).catch(e => { console.error(e); process.exitCode = 1; });
