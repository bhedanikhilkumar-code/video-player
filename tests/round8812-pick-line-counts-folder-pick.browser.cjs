// Round 8812: the line beside Choose files says what is in the player's selection. Choosing a folder fills that
// selection without touching the file input, and the line asked the input - so a folder of three videos was announced
// as "No file chosen" beside three rows and a file already open. Both directions: a selection made with the folder is
// counted, and an empty selection still says nothing is chosen (the case round 8602 fixed, kept).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round445-harness.cjs')(async ({ p, pick, files, bytes, errors }) => {
  const pickLine = () => p.evaluate(() => document.getElementById('lpPickName').textContent || '');
  const rows = () => p.evaluate(() => Array.from(document.querySelectorAll('#lpQueue .file-name')).map((n) => n.textContent));

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp8812-'));
  ['Alpha.mp4', 'Bravo.mp4', 'Charlie.mp4'].forEach((n) => fs.writeFileSync(path.join(dir, n), bytes));

  try {
    // A folder is the only picker used: the file input stays empty the whole time.
    await p.locator('#lpFolder').setInputFiles(dir);
    await p.waitForTimeout(1200);

    const chosen = await rows();
    assert.equal(chosen.length, 3, 'the folder put three videos in the selection');
    const open = await p.evaluate(() => document.getElementById('lpVideo').dataset.fileName276 || '');
    assert.ok(open, 'and one of them is open in the player');
    const inputHolds = await p.evaluate(() => (document.getElementById('lpFile').files || []).length);
    assert.equal(inputHolds, 0, 'the Choose files input was never used');

    // RED: the line said "No file chosen" while three rows and a file sat right there.
    const said = await pickLine();
    assert.equal(said, '3 files chosen', `the line counts the selection: "${said}"`);

    // One file chosen with the other picker is still named, as it was before.
    await pick([files[0]]);
    await p.waitForTimeout(600);
    assert.equal(await pickLine(), 'Opening.mp4', 'a single file is still named');

    // And an empty selection says nothing is chosen.
    await p.evaluate(() => document.querySelector('button[data-file-remove="0"]').click());
    await p.waitForTimeout(600);
    assert.equal(await rows().then((r) => r.length), 0, 'the last row was removed');
    assert.equal(await pickLine(), 'No file chosen', 'and with nothing in the selection the line says so');

    assert.deepEqual(errors, []);
    console.log('PASS round 8812: the pick line counts a folder selection, names a single file, and still says nothing is chosen when the selection is empty');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
