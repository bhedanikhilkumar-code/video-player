// Round 17381 (w9-notes): the Continue watching text file carries every waiting video and where it stopped.
//
// The chip's toast says the file was saved; nothing pinned what the file carries. The point of that file is the
// position: a person opens it to know where they were, so each row carries the video's name, the time it stopped at,
// and the link back - numbered, in the order the card shows them.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const A = 'dQw4w9WgXcQ', B = 'aaaaaaaaaaa';
  await p.evaluate(([A, B]) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], favs: [], later: [],
      hist: [{ id: A, title: 'first video', t: 45, dur: 300 }, { id: B, title: 'second video', t: 130, dur: 600 }]
    }));
  }, [A, B]);
  await boot();
  await p.waitForTimeout(1200);
  const [download] = await Promise.all([
    p.waitForEvent('download', { timeout: 20000 }),
    p.evaluate(() => { const b = document.getElementById('contTxtBtn'); if (!b) throw new Error('no Continue watching text-file chip'); b.click(); })
  ]);
  const tmp = '/tmp/w9-cont-file-' + process.pid + '.txt';
  await download.saveAs(tmp);
  const text = fs.readFileSync(tmp, 'utf8');
  try { fs.unlinkSync(tmp); } catch (e) {}
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  assert.equal(lines.length, 4, 'two videos, each with its line and its link: ' + JSON.stringify(lines));
  assert.match(lines[0], /^1\. first video \(left at \d+:\d\d\)$/, 'the first row numbers the video and says where it stopped: ' + JSON.stringify(lines[0]));
  assert.equal(lines[1], 'https://youtu.be/' + A, 'and carries its link: ' + JSON.stringify(lines[1]));
  assert.match(lines[2], /^2\. second video \(left at \d+:\d\d\)$/, 'the second row does the same: ' + JSON.stringify(lines[2]));
  assert.equal(lines[3], 'https://youtu.be/' + B, 'and carries its link');
  assert.match(lines[0], /\(left at 0:45\)/, 'the position is the one the store holds: ' + JSON.stringify(lines[0]));
  assert.doesNotMatch(text, /undefined|null|NaN/, 'no row prints a missing value: ' + JSON.stringify(text));
  assert.deepEqual(errors, []);
  console.log('PASS the Continue watching text file carries every waiting video and where it stopped');
}).catch(e => { console.error('FAIL', e && e.message); process.exit(1); });
