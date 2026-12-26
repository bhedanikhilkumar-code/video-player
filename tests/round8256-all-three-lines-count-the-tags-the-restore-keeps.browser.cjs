// Round 8256: 8255 made the restore keep only the tags the tag reader can show, but the export summary and Check
// backup still counted the raw rows in the file, so one file was described as carrying three videos' tags by the lines
// that describe it and two by the line that imports it. The test seeds a store holding one usable video's tags, one
// video id the reader refuses and a ninth tag over the cap, then reads all three lines for that one file and requires
// them to agree. The negative half: a store whose tags are all refused is not described as carrying any.
const assert = require('node:assert/strict'), fs = require('node:fs');
const A = 'aaaaaaaaaaa', B = 'short', C = 'ccccccccccc';
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = async (tags) => {
    await boot();
    await p.evaluate((t) => {
      localStorage.setItem('vp-tags.v1', JSON.stringify(t));
      localStorage.removeItem('vp-lastrestore.v1');
    }, tags);
    await boot();
    if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  };
  const lines = async () => {
    // the export summary
    await p.evaluate(() => { document.getElementById('libBackupMsg').textContent = ''; });
    const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
    await p.waitForTimeout(300);
    const summary = await p.evaluate(() => document.getElementById('libBackupMsg').textContent);
    const file = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    // Check backup, on that same file
    const check = await p.evaluate((f) => window.__vpCheckBackup(f), JSON.stringify(file));
    // the restore line, by importing it
    await p.evaluate(() => { localStorage.removeItem('vp-tags.v1'); localStorage.removeItem('vp-lastrestore.v1'); window.vpConfirm = function () { return Promise.resolve(true); }; });
    await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
    await p.waitForTimeout(2500);
    const ledger = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null') || {}).text || '');
    return { summary, check, ledger };
  };

  // 1. one usable video, one refused id, one ninth tag
  await seed({ [A]: ['focus', 'work'], [B]: ['bad id'], [C]: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'] });
  const all = await lines();
  assert.match(all.summary, /Video tags included: 2/, 'the export summary counts the two videos the restore will keep: ' + JSON.stringify(all.summary));
  assert.match(all.check, /Video tags 2/, 'Check backup counts the same two: ' + JSON.stringify(all.check));
  assert.match(all.ledger, /Video tags restored: 2/, 'and the restore reports the same two: ' + JSON.stringify(all.ledger));

  // 2. nothing usable: no line claims tags
  await seed({ [B]: ['bad id'] });
  const none = await lines();
  assert.doesNotMatch(none.summary, /Video tags/, 'no tags claimed by the export summary: ' + JSON.stringify(none.summary));
  assert.doesNotMatch(none.check, /Video tags/, 'no tags claimed by Check backup: ' + JSON.stringify(none.check));
  assert.doesNotMatch(none.ledger, /Video tags/, 'no tags claimed by the restore: ' + JSON.stringify(none.ledger));
  assert.deepEqual(errors, []);
  console.log('PASS the export summary, Check backup and the restore line count the same tags for one file');
}).catch(e => { console.error(e); process.exitCode = 1; });
