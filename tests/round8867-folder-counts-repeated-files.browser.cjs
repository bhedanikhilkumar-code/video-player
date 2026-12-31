// A recursive folder pick can contain identical file keys in different subfolders.
// Each picked file should be accounted for without adding the same key twice.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
require('./round538-harness.cjs')(async ({ p }) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-8867-'));
  try {
    for (const sub of ['a', 'b']) {
      fs.mkdirSync(path.join(dir, sub));
      const file = path.join(dir, sub, 'same.mp4');
      fs.writeFileSync(file, 'same bytes');
      fs.utimesSync(file, 1700000000, 1700000000);
    }
    const count = () => p.evaluate(() => window.vpLocalPlan276().files.length);
    const toast = p.locator('#vpToast');
    await p.locator('#lpFolder').setInputFiles(dir);
    await p.waitForFunction(() => window.vpLocalPlan276().files.length === 1);
    assert.equal(await count(), 1);
    assert.match(await toast.textContent(), /Duplicates in this pick skipped: 1\./, 'the second file in the folder must be counted');
    assert.doesNotMatch(await toast.textContent(), /already here/, 'nothing matched the old queue');

    await p.locator('#lpFolder').setInputFiles(dir);
    assert.equal(await count(), 1);
    assert.match(await toast.textContent(), /Added 0 videos.*2 were already here/, 'both picked files now match the existing queue');
    assert.doesNotMatch(await toast.textContent(), /Duplicates in this pick/, 'a file is counted in only one category');
    console.log('PASS recursive folder counts duplicate picks without adding duplicate rows');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}).catch(error => { console.error(error); process.exitCode = 1; });
