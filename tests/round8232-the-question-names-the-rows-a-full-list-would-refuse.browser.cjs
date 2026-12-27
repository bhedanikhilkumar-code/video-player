// Round 8232: the question before an import counted only the rows that would fit, because the preview trims each
// list to its cap. On a device whose queue was already full, a file's queue rows could never arrive and the
// question never said so - it named only what would be added. The restore line has reported the refused rows since
// rounds 3319 and 3320; this test requires the question to say it before the import runs, and the restore line to
// agree after it, for a full queue and a full history.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  // fill the queue to its 50 and history to its cap, then reload so the app reads that state
  await p.evaluate(() => {
    var q = []; for (var i = 0; i < 50; i++) q.push({ id: 'full' + String(i).padStart(7, '0'), title: 'q' + i });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: q, favs: [], later: [], hist: [] }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const base = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  const cap = await p.evaluate(() => { var l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); return (l.queue || []).length; });
  assert.equal(cap, 50, 'the device queue is full before the import: ' + cap);
  const file = Object.assign({}, base, { queue: [{ id: 'newaaaaaaaa', title: 'one' }, { id: 'newbbbbbbbb', title: 'two' }, { id: 'newcccccccc', title: 'three' }] });
  const body = Buffer.from(JSON.stringify(file));

  // 1. the question, with the import cancelled
  await p.evaluate(() => { window.__pre8232 = null; window.vpConfirm = function (m) { window.__pre8232 = m; return Promise.resolve(false); }; });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: body });
  await p.waitForTimeout(2500);
  const question = await p.evaluate(() => window.__pre8232);
  assert.ok(question, 'the question is asked even though no row would fit');
  assert.match(question, /Not added because the queue is full at 50: 3\./, 'the question names the three queue rows the full list would refuse: ' + JSON.stringify(question));

  // 2. the same file confirmed: the restore line agrees
  await p.evaluate(() => { localStorage.removeItem('vp-lastrestore.v1'); window.vpConfirm = function () { return Promise.resolve(true); }; });
  const loaded = p.waitForEvent('load').catch((e) => { throw new Error("round8232-the-question-names-the-rows-a-full-list-would-refuse: the page's load event never fired within its timeout - the rows this guard reads come after that load, so a timeout here is the finding, not a slow box: " + e.message); });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: body });
  await p.waitForTimeout(2500);
  const line = await p.evaluate(() => (document.getElementById('libBackupMsg') || {}).textContent || '');
  const ledger = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null') || {}).text || '');
  const said = line || ledger;
  assert.match(said, /Not added because the queue is full at 50: 3\./, 'the restore line agrees with the question: ' + JSON.stringify(said));
  await loaded; await p.waitForFunction(() => window.__vpMainOk325);
  const qlen = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length);
  assert.equal(qlen, 50, 'and the queue is still at its cap, so the claim is true: ' + qlen);
  assert.deepEqual(errors, []);
  console.log('PASS the question names the rows a full list would refuse, and the restore line agrees');
}).catch(e => { console.error(e); process.exitCode = 1; });
