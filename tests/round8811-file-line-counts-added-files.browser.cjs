// Round 8811: the line under the player says which file you are on out of how many - "File 1 of 3: name". The row
// numbers and the heading both follow the list when more videos join it (Choose a folder adds to the selection
// instead of replacing it, round 8857), but the line kept the count it was built with, so a person with seven rows
// on screen read "of 3" under the player. Same file, same row, wrong total - the other half of the drift round 8810
// fixed for the row number.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round445-harness.cjs')(async ({ p, pick, files, bytes, errors }) => {
  const line = () => p.evaluate(() => document.getElementById('lpSessionMsg').textContent || '');
  const state = () => p.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('#lpQueue button[data-file-index]'));
    const v = document.getElementById('lpVideo');
    return {
      rows: rows.length,
      numbers: rows.map((b) => b.querySelector('.file-number').textContent),
      heading: document.getElementById('lpQueueH').textContent,
      playing: v.dataset.fileName276 || '',
      src: v.getAttribute('src') || '',
      paused: v.paused,
    };
  });

  // A folder the browser can pick, holding two videos that are not in the selection yet.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp8811-'));
  fs.writeFileSync(path.join(dir, 'Extra one.mp4'), bytes);
  fs.writeFileSync(path.join(dir, 'Extra two.mp4'), bytes);

  try {
    await pick([files[0], files[1], files[2]]);
    await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('button[data-file-index="0"]').click());
    await p.waitForTimeout(900);

    const before = await state();
    assert.equal(before.rows, 3, 'three files are in the selection');
    assert.match(await line(), /^File 1 of 3: Opening\.mp4/, 'and the line counts three');

    // The real door: Choose a folder adds its videos to the selection.
    await p.locator('#lpFolder').setInputFiles(dir);
    await p.waitForTimeout(900);

    const after = await state();
    assert.equal(after.rows, 5, 'the folder added two rows instead of replacing the selection');
    assert.deepEqual(after.numbers, ['01', '02', '03', '04', '05'], 'and the row numbers run to five');
    assert.match(after.heading, /\(5\)/, `the heading counts five: "${after.heading}"`);
    assert.equal(after.playing, 'Opening.mp4', 'the same file is still open');
    assert.equal(after.src, before.src, 'adding files did not reload it');
    assert.equal(after.paused, false, 'and it is still playing');

    // RED: the line still said "of 3" while the list held five rows.
    const afterAdd = await line();
    assert.match(afterAdd, /^File 1 of 5: Opening\.mp4/, `the line counts the list as it is now: "${afterAdd}"`);

    // And it still names the right row: open the last one and the line follows it. The folder's own order is the
    // browser's, so the name is read from the row rather than assumed.
    const fifth = await p.evaluate(() => document.querySelectorAll('#lpQueue .file-name')[4].textContent);
    assert.match(fifth, /^Extra (one|two)\.mp4$/, `the fifth row is one of the added files: "${fifth}"`);
    await p.evaluate(() => document.querySelector('button[data-file-index="4"]').click());
    await p.waitForTimeout(900);
    const last = await line();
    assert.equal(last.indexOf('File 5 of 5: ' + fifth), 0, `opening the last row names it as the fifth of five: "${last}"`);

    assert.deepEqual(errors, []);
    console.log('PASS round 8811: adding videos to the selection updates the "File N of M" count as well as the rows');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
