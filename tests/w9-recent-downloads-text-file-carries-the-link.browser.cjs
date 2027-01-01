// Round 17393 (w9-notes): the recent-downloads text file carries every download with the link it came from.
//
// The chip's toast says the file was saved; nothing pinned what the file carries. That file exists so a person can
// find a file again, so each row is numbered, carries the title it was saved under, the kind of file where the app
// knows it, and the address it came from.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-dl-hist', JSON.stringify([
      { title: 'first download', url: 'https://example.test/one.mp4', kind: 'video', ts: 1767200000000 },
      { title: 'second download', url: 'https://example.test/two.mp3', kind: 'mp3', codec: 'opus', ts: 1767200100000 }
    ]));
  });
  await boot();
  await p.waitForTimeout(1200);
  const [download] = await Promise.all([
    p.waitForEvent('download', { timeout: 20000 }),
    p.evaluate(() => { const b = document.getElementById('dlHistTxtBtn'); if (!b) throw new Error('no recent-downloads text-file chip'); b.click(); })
  ]);
  const tmp = '/tmp/w9-dl-file-' + process.pid + '.txt';
  await download.saveAs(tmp);
  const text = fs.readFileSync(tmp, 'utf8');
  try { fs.unlinkSync(tmp); } catch (e) {}
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  assert.equal(lines.length, 2, 'one row per download: ' + JSON.stringify(lines));
  assert.match(lines[0], /^1\. first download\b/, 'the first row is numbered and named: ' + JSON.stringify(lines[0]));
  assert.ok(lines[0].indexOf('https://example.test/one.mp4') >= 0, 'and carries the address it came from: ' + JSON.stringify(lines[0]));
  assert.match(lines[1], /^2\. second download\b/, 'the second row is numbered and named: ' + JSON.stringify(lines[1]));
  assert.ok(lines[1].indexOf('https://example.test/two.mp3') >= 0, 'and carries its address');
  assert.match(lines[1], /\(OPUS\)/, 'an audio download names its format: ' + JSON.stringify(lines[1]));
  assert.doesNotMatch(text, /undefined|null|NaN/, 'no row prints a missing value: ' + JSON.stringify(text));
  assert.deepEqual(errors, []);
  console.log('PASS the recent-downloads text file carries every download with the link it came from');
}).catch(e => { console.error('FAIL', e && e.message); process.exit(1); });
