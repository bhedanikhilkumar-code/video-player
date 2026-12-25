// Round 8811, the direction that only ever ran green: opening a row of a list that grew still names that row and the new
// total. It shares a file with the round's red assertion, so a red pass dies before it - which is exactly when you want
// to know about it. Measured on the unpatched tree before this file existed: it already held, because opening a row
// writes the line from the position it is opening. So this is the guard against the round 8811 change overreaching,
// not evidence the fix changed anything, and it is not reported as such.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round445-harness.cjs')(async ({ p, pick, files, bytes, errors }) => {
  const line = () => p.evaluate(() => document.getElementById('lpSessionMsg').textContent || '');
  const rowName = (i) => p.evaluate((n) => document.querySelectorAll('#lpQueue .file-name')[n].textContent, i);
  const rowNumber = (i) => p.evaluate((n) => document.querySelectorAll('#lpQueue .file-number')[n].textContent, i);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp8811b-'));
  fs.writeFileSync(path.join(dir, 'Extra one.mp4'), bytes);
  fs.writeFileSync(path.join(dir, 'Extra two.mp4'), bytes);

  try {
    await pick([files[0], files[1], files[2]]);
    await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('button[data-file-index="0"]').click());
    await p.waitForTimeout(900);
    assert.match(await line(), /^File 1 of 3: Opening\.mp4/, 'the selection starts at three files with the first open');

    await p.locator('#lpFolder').setInputFiles(dir);
    await p.waitForTimeout(900);
    assert.equal(await p.evaluate(() => document.querySelectorAll('#lpQueue button[data-file-index]').length), 5,
      'the folder added its two videos to the selection');

    // Open a row that was not there when the line was last written: it has to name that row and the count as it is now.
    const fifth = await rowName(4);
    assert.equal(await rowNumber(4), '05', 'the row that was added last is row five');
    await p.evaluate(() => document.querySelector('button[data-file-index="4"]').click());
    await p.waitForTimeout(900);
    const last = await line();
    assert.equal(last.indexOf('File 5 of 5: ' + fifth), 0, `opening the added row names it as the fifth of five: "${last}"`);

    // And back to the first row of the longer list.
    const first = await rowName(0);
    await p.evaluate(() => document.querySelector('button[data-file-index="0"]').click());
    await p.waitForTimeout(900);
    const back = await line();
    assert.equal(back.indexOf('File 1 of 5: ' + first), 0, `and going back names the first of five: "${back}"`);

    assert.deepEqual(errors, []);
    console.log('PASS round 8811b: opening a row of a selection that grew names that row and the count as it is now, in both directions along the list');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
