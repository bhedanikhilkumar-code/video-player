// Round 9470: the .txt import reads a long file in chunks of the box's 6000 characters, and it cut at exactly 6000 -
// so a row that straddled the boundary lost the title line above its link. Round 9469 made the import read the titles
// the file carries, which makes that cut visible: the row came back with an empty title while its neighbours kept
// theirs. The cut lands on a line boundary now, so a row is never split.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  // 50 rows with long titles: the app's own text format, and longer than the 6000-character box.
  const ids = [];
  for (let i = 0; i < 50; i++) ids.push(('r' + i + 'xxxxxxxxxx').slice(0, 11));
  const rows = [];
  for (let i = 0; i < 50; i++) rows.push((i + 1) + '. Row ' + i + ' ' + 'x'.repeat(110) + '\nhttps://youtu.be/' + ids[i % ids.length] + '?i=' + i);
  const text = rows.join('\n\n') + '\n';
  assert.ok(text.length > 6000, 'the fixture is longer than the box: ' + text.length);

  await p.evaluate(t => {
    const dt = new DataTransfer();
    dt.items.add(new File([t], 'video-player-queue.txt', { type: 'text/plain' }));
    const inp = document.getElementById('queueTxtFile');
    inp.files = dt.files;
    inp.dispatchEvent(new Event('change', { bubbles: true }));
  }, text);
  await p.waitForTimeout(3500);

  const q = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []);
  assert.equal(q.length, 50, 'all fifty rows landed: ' + q.length);
  const untitled = q.filter(x => !x.title || !/^Row \d+ /.test(x.title));
  assert.deepEqual(untitled.map(x => x.id), [], 'every row kept the title its line carried: ' + JSON.stringify(untitled.map(x => x.id + '=' + x.title)));
  assert.deepEqual(errors, []);
  console.log('PASS a long text file imports all fifty rows and none loses its title to the chunk boundary');
}).catch(error => { console.error(error); process.exitCode = 1; });
