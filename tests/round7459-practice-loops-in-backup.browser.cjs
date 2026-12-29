// Run: node tests/round7459-practice-loops-in-backup.browser.cjs
// Round 7459: the remembered practice loop per device file (vp-lploops.v1, rounds 7547 and 7549) rode no
// backup - the export list and the import list both missed it - so a restore on a new phone forgot every
// passage that had been drilled and kept. The backup carries it now and the import puts it back.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const KEY = 'lesson.mp4|12345|1700000000000';
const ROW = { a: 1.5, b: 4.25, n: 3, l: 10, c: 2, h: 1 };
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate((row) => {
    var o = {}; o['lesson.mp4|12345|1700000000000'] = row;
    localStorage.setItem('vp-lploops.v1', JSON.stringify(o));
  }, ROW);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const dl = p.waitForEvent('download');
  await p.click('#libExport');
  const download = await dl;
  const file = await download.path();
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const got = data && data.settings && data.settings['vp-lploops.v1'];
  assert.ok(got && got[KEY], 'the backup must carry the remembered practice loops, settings had: ' + JSON.stringify(Object.keys((data && data.settings) || {}).slice(0, 8)));
  assert.deepEqual(got[KEY], ROW, 'the loop must come through whole');
  // and the import puts it back on a device that has none
  await p.evaluate(() => localStorage.removeItem('vp-lploops.v1'));
  await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  await p.waitForFunction((k) => {
    try { var o = JSON.parse(localStorage.getItem('vp-lploops.v1') || '{}'); return !!(o && o[k]); } catch (e) { return false; }
  }, KEY, { timeout: 8000 });
  const back = await p.evaluate((k) => JSON.parse(localStorage.getItem('vp-lploops.v1'))[k], KEY);
  assert.deepEqual(back, ROW, 'the import must restore the remembered loop whole');
  assert.deepEqual(errors, []);
  console.log('PASS the remembered practice loops ride the backup both ways');
}).catch(e => { console.error(e); process.exitCode = 1; });
