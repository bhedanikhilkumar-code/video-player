// GUARD-BUDGET: 50 s - one boot, three saved copies.
// Round 13908 (lane 13): the storage line is repainted when the shelf changes.
//
// "App data on this device: 4.1 KB · saved files and frames: 144 KB" was painted once at load and never again. Measured on the
// tip with three device files saved: navigator.storage.estimate().usageDetails.indexedDB went from 147,456 to 1,376,256 bytes
// while the line still read 144 KB - the one place a person looks before clearing something, out by a factor of nine.
const assert = require('node:assert/strict');
const fs = require('node:fs');

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const read = () => p.evaluate(async () => {
    const e = await navigator.storage.estimate();
    const idb = Number((e.usageDetails || {}).indexedDB) || 0;
    const size = (typeof window.__vpSize9485 === 'function') ? window.__vpSize9485(idb)
      : (idb >= 1048576 ? (idb / 1048576).toFixed(1) + ' MB' : (idb / 1024).toFixed(idb < 10240 ? 1 : 0) + ' KB');
    const el = [...document.querySelectorAll('*')].find((x) => x.children.length === 0 && /App data on this device/.test(x.textContent || ''));
    return { idb, want: size, line: el ? el.textContent.trim().slice(0, 140) : 'none' };
  });
  const before = await read();
  const bytes = fs.readFileSync(__dirname + '/round9218-thirty-seconds.mp4');
  await p.locator('input[aria-label="Save device files offline"]').setInputFiles([
    { name: 'z1.mp4', mimeType: 'video/mp4', buffer: bytes },
    { name: 'z2.mp4', mimeType: 'video/mp4', buffer: bytes },
    { name: 'z3.mp4', mimeType: 'video/mp4', buffer: bytes },
  ]);
  await p.waitForTimeout(7000);
  const after = await read();
  console.log('before ' + JSON.stringify(before) + '\nafter ' + JSON.stringify(after));
  assert.ok(after.idb > before.idb * 2, 'the saved copies are really in the store, saw ' + before.idb + ' -> ' + after.idb);
  assert.ok(after.line.includes(after.want), 'the line names the bytes that are there: wanted ' + after.want + ', line ' + JSON.stringify(after.line));
  assert.deepEqual(errors, []);
}).catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
