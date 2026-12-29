// Round 8857: one pick of a folder. Before this a person with a folder of local videos picked them one at a time, and the
// picker replaced the list rather than adding to it. This test picks a folder holding two videos and one file that
// cannot play, and requires the videos to be added, the text file to be skipped and counted, and a second pick of the
// same folder to add nothing and say how many were already there - both numbers in one line.
//
// Honest limits: the folder path needs the browser's directory picker (webkitdirectory). Where that is missing the same
// chip opens the multi-file picker and says "Choose files instead"; that fallback is what the test drives when it sets
// files on the same input, since the harness cannot open a native directory chooser.
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-folder8857-'));
  fs.writeFileSync(path.join(dir, 'a.mp4'), 'x');
  fs.writeFileSync(path.join(dir, 'b.mp4'), 'yy');
  fs.writeFileSync(path.join(dir, 'notes.txt'), 'notes');
  await boot();
  const count = () => p.evaluate(() => (window.vpLocalPlan276 ? window.vpLocalPlan276().files.length : -1));
  const note = () => p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');

  await p.locator('#lpFolder').setInputFiles(dir);
  await p.waitForTimeout(600);
  const first = { n: await count(), note: await note() };
  assert.equal(first.n, 2, 'both videos joined the list: ' + JSON.stringify(first));
  assert.match(first.note, /Added 2 videos/, 'and the line says how many came in: ' + JSON.stringify(first));
  assert.match(first.note, /Skipped files that cannot be played here: 1\./, 'and counts the file that cannot play: ' + JSON.stringify(first));

  await p.locator('#lpFolder').setInputFiles(dir);
  await p.waitForTimeout(600);
  const second = { n: await count(), note: await note() };
  assert.equal(second.n, 2, 'picking the same folder again adds nothing: ' + JSON.stringify(second));
  assert.match(second.note, /2 were already here/, 'and says both numbers: ' + JSON.stringify(second));

  const keyed = await p.evaluate(() => {
    const f = { name: 'a.mp4', size: 1, lastModified: 42 };
    return [window.__vpFileKey8857(f), window.__vpFileKey8857({ name: 'a.mp4', size: 1, lastModified: 43 })];
  });
  assert.notEqual(keyed[0], keyed[1], 'two files that differ by one fact have different keys: ' + JSON.stringify(keyed));

  assert.deepEqual(errors, []);
  console.log('PASS a folder pick adds its videos, counts the ones already here and the ones that cannot play');
}).catch(e => { console.error(e); process.exitCode = 1; });
