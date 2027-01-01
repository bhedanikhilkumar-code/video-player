// Round 9533 (w2): leaving the page with subtitle edits that were never saved asks first.
//
// Measured before this: an edit applied in the workbench lived only in the tab. No beforeunload guard was installed at
// any point - clean page, file open, edit applied - and a reload left an empty list. The app knows the lines differ from
// the ones it loaded (round 9532 uses exactly that), so this is the same "nobody asked" shape as the file switch.
//
// The guard is on only while the open lines differ from the ones loaded, and saving clears it: once the file is on disk
// there is nothing to warn about. The browser prints its own sentence; the string here is the one a browser that shows
// the page's words will use, in the page's language.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'round9533-'));
fs.writeFileSync(path.join(DIR, 'first.vtt'), fs.readFileSync(path.join(__dirname, 'cues9527.vtt'), 'utf8'));

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => {
    document.querySelectorAll('.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); });
    const c = document.getElementById('transcriptCard261'); if (c) c.open = true;
    const e = document.getElementById('subtitleEdit262'); if (e) e.open = true;
  });
  await p.waitForTimeout(700);
  const guarded = () => p.evaluate(() => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; });

  assert.equal(await guarded(), false, 'a page with nothing open does not hold the person back');

  await p.locator('#trFile261').setInputFiles(path.join(DIR, 'first.vtt'));
  await p.waitForTimeout(1200);
  assert.equal(await guarded(), false, 'a file open with no edits does not either');

  await p.evaluate(() => {
    const s = document.getElementById('edCue262'); s.value = '0'; s.dispatchEvent(new Event('change', { bubbles: true }));
    const t = document.getElementById('edText262'); t.value = 'EDITED'; t.dispatchEvent(new Event('input', { bubbles: true }));
    const b = document.getElementById('edApply262'); if (b) b.click();
  });
  await p.waitForTimeout(600);
  assert.equal(await guarded(), true, 'an edit that is not saved holds the person back');

  // Saving puts the edits on disk, so the warning has nothing left to warn about.
  let name = null;
  const onDl = (d) => { name = d.suggestedFilename(); };
  p.on('download', onDl);
  await p.evaluate(() => { const b = document.getElementById('edExport262'); if (b) b.click(); });
  await p.waitForTimeout(1200);
  p.off('download', onDl);
  assert.equal(name, 'first-edited.vtt', 'the save happened');
  assert.equal(await guarded(), false, 'and after saving it lets the person go');

  assert.deepEqual(errors, []);
  console.log('PASS leaving with unsaved subtitle edits asks first, and a save lets the person go');
}).catch((e) => { console.error(e); process.exitCode = 1; });
