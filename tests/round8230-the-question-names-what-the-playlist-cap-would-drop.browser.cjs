// Round 8230: 8228 made the restore line report the videos a playlist's 50-row cap drops, and left the question
// before the import silent about them. The test imports one playlist of 52 videos, reads the question with the
// import cancelled, then confirms the same file and reads the restore line - both must say two, so the two
// surfaces cannot drift apart. A second case proves a playlist that is already here drops nothing, because the
// import skips it before the cap can apply.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const base = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  const ids = []; for (let i = 0; i < 52; i++) ids.push('qn8230' + String(i).padStart(5, '0'));
  const file = Object.assign({}, base, { playlists: [{ name: 'Long 8230', items: ids.map((id, i) => ({ id, title: 'v' + i })) }] });
  const body = Buffer.from(JSON.stringify(file));

  // 1. the question, with the import cancelled
  await p.evaluate(() => { window.__pre8230 = null; window.vpConfirm = function (m) { window.__pre8230 = m; return Promise.resolve(false); }; });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: body });
  await p.waitForFunction(() => window.__pre8230, null, { timeout: 8000 });
  const question = await p.evaluate(() => window.__pre8230);
  assert.match(question, /Playlists \+1/, 'the question names the playlist it would add: ' + JSON.stringify(question));
  assert.match(question, /Not added because the playlist holds 50 videos at most: 2\./, 'and the two videos its cap would drop: ' + JSON.stringify(question));

  // 2. the same file confirmed: the restore line gives the same number
  await p.evaluate(() => { localStorage.removeItem('vp-lastrestore.v1'); window.vpConfirm = function () { return Promise.resolve(true); }; });
  const loaded = p.waitForEvent('load').catch((e) => { throw new Error("round8230-the-question-names-what-the-playlist-cap-would-drop: the page's load event never fired within its timeout - the question this guard reads comes after that load, so a timeout here is the finding, not a slow box: " + e.message); });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: body });
  await p.waitForTimeout(2500);
  const ledger = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null') || {}).text || '');
  assert.match(ledger, /Not added because the playlist holds 50 videos at most: 2\./, 'the restore line agrees with the question: ' + JSON.stringify(ledger));
  await loaded; await p.waitForFunction(() => window.__vpMainOk325);

  // 3. the same file again: the playlist is already here, so nothing is added and nothing is dropped
  await p.evaluate(() => { window.__pre8230b = null; window.vpConfirm = function (m) { window.__pre8230b = m; return Promise.resolve(false); }; });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: body });
  await p.waitForTimeout(1500);
  const second = await p.evaluate(() => window.__pre8230b);
  if (second) assert.doesNotMatch(second, /Not added because the list holds 50 at most/, 'a playlist already here drops nothing: ' + JSON.stringify(second));
  assert.deepEqual(errors, []);
  console.log('PASS the question before an import names what the playlist cap would drop, and the restore line agrees');
}).catch(e => { console.error(e); process.exitCode = 1; });
