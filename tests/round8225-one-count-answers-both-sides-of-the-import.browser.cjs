// Round 8225: the number of saved rows a restore has to leave out is asked for twice - in the question before the
// import runs and in the line after it - and the storage ledger keeps that same line. Two copies of the same
// arithmetic agree today and drift next month, so this test pins them to one answer and to one expression.
// It uses one file: the question is read with the import cancelled, then the same file is confirmed and the
// restore ledger read. Both must say 3, for two refused queue rows and one refused history row. It also reads the
// source to require the count is written once, not once per surface.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const base = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  const file = Object.assign({}, base, {
    queue: [{ id: 'aaaaaaaaaaa', title: 'kept' }, { id: 'short', title: 'bad id' }, { title: 'no id' }],
    history: [{ id: 'ddddddddddd', title: 'one history row' }, { id: 'zz', title: 'bad history id' }]
  });
  const body = Buffer.from(JSON.stringify(file));

  // 1. the question, with the import cancelled
  await p.evaluate(() => { window.__pre8225 = null; window.vpConfirm = function (m) { window.__pre8225 = m; return Promise.resolve(false); }; });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: body });
  await p.waitForFunction(() => window.__pre8225, null, { timeout: 8000 });
  const question = await p.evaluate(() => window.__pre8225);
  const asked = question.match(/Left out saved rows it could not read: (\d+)\./);
  assert.ok(asked, 'the question names how many rows it would leave out: ' + JSON.stringify(question));

  // 2. the same file, confirmed, and the ledger it leaves behind
  await p.evaluate(() => { localStorage.removeItem('vp-lastrestore.v1'); window.vpConfirm = function () { return Promise.resolve(true); }; });
  const loaded = p.waitForEvent('load').catch(() => {});
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: body });
  await p.waitForTimeout(2500);
  const ledger = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null') || {}).text || '');
  const said = ledger.match(/Left out saved rows it could not read: (\d+)\./);
  assert.ok(said, 'the restore line names how many rows it left out: ' + JSON.stringify(ledger));
  assert.equal(asked[1], '3', 'the question counts the two refused queue rows and the refused history row: ' + question);
  assert.equal(said[1], asked[1], 'the question and the restore line give one answer for one file: ' + JSON.stringify({ question, ledger }));

  // 3. one expression, not one per surface
  const src = fs.readFileSync('index.html', 'utf8');
  assert.equal((src.match(/if \(!validItem\(x\)\) n\+\+;/g) || []).length, 1, 'the count is written once');
  assert.equal((src.match(/badRows8223\+\+|badPre8224\+\+/g) || []).length, 0, 'and no surface counts it again');
  assert.ok(/var badRows8223 = leftOutRows8225\(d\);/.test(src), 'the restore asks for the count');
  assert.ok(/var badPre8224 = leftOutRows8225\(d\);/.test(src), 'and so does the question');
  await loaded; await p.waitForFunction(() => window.__vpMainOk325);
  assert.deepEqual(errors, []);
  console.log('PASS one count answers the question before the import and the line after it');
}).catch(e => { console.error(e); process.exitCode = 1; });
