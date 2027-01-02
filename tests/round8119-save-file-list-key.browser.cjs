/* Round 8119 (w2) - a pin, not a fix. The sheet says "$" with files picked saves the file list as a
   text file. The observable is the file itself: the key clicks #lpTxtBtn, and the download's content
   must name the files that are actually picked - a key that writes an empty or stale list would pass
   a test that only checked a toast.
   Passes on the tree as it stands. Proven able to fail: with the "$" handler's click removed in a
   mutation that was not committed, no download arrives and the first assertion goes red. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick, files, origin }) => {
  await p.goto(origin + '/?v=dQw4w9WgXcQ&cb=8119');
  await p.waitForFunction(() => window.__vpMainOk325 && !document.getElementById('controls').hidden);
  await pick(files.slice(0, 3));
  await p.waitForFunction(() => document.querySelector('#lpVideo').readyState >= 2);
  await p.waitForTimeout(700);

  const before = await p.evaluate(() => {
    const b = document.getElementById('lpTxtBtn');
    return { found: !!b, hidden: b ? b.hidden : null, disabled: b ? b.disabled : null, visible: b ? !!b.offsetParent : null };
  });
  assert.equal(before.visible, true, 'the save-list chip is on screen with files picked: ' + JSON.stringify(before));

  const got = await new Promise((resolve) => {
    p.once('download', (d) => resolve(d));
    setTimeout(() => resolve(null), 5000);
    p.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); }).catch(() => {});
    p.keyboard.press('$').catch(() => {});
  });
  assert.ok(got, 'the $ key produced a file');
  const tmp8119 = '/tmp/r8119-' + Date.now() + '.txt'; await got.saveAs(tmp8119); const text = require('node:fs').readFileSync(tmp8119, 'utf8');
  ['Opening.mp4', 'Middle.mp4', 'Finale.mp4'].forEach((name) => {
    assert.ok(text.includes(name), 'the saved list names ' + name + ': ' + JSON.stringify(text.slice(0, 120)));
  });
  assert.ok(!text.includes('Encore.mp4'), 'and does not name a file that was not picked: ' + JSON.stringify(text.slice(0, 120)));

  console.log('Round 8119 save file list key: $ saves a text file naming the files that are picked');
});
