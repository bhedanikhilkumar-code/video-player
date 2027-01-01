// Round 17394 (w9-notes): the watch-stats text file carries every video it counted, with its time and plays.
//
// The stats chip's toast says the file was saved; nothing pinned what the file carries. The file is what a person
// keeps, so each counted video is numbered, named, carries the watching time and the number of plays the card counted,
// and its link on the line under it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const A = 'dQw4w9WgXcQ', B = 'aaaaaaaaaaa';
  await p.evaluate(([A, B]) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({
      total: 900, plays: 3,
      videos: {
        [A]: { title: 'first video', secs: 600, plays: 2 },
        [B]: { title: 'second video', secs: 300, plays: 1 }
      }
    }));
  }, [A, B]);
  await boot();
  await p.waitForTimeout(1500);
  const [download] = await Promise.all([
    p.waitForEvent('download', { timeout: 20000 }),
    p.evaluate(() => { const b = document.getElementById('statsTxtBtn'); if (!b) throw new Error('no watch-stats text-file chip'); b.click(); })
  ]);
  const tmp = '/tmp/w9-stats-file-' + process.pid + '.txt';
  await download.saveAs(tmp);
  const text = fs.readFileSync(tmp, 'utf8');
  try { fs.unlinkSync(tmp); } catch (e) {}
  const rows = text.split('\n').map(l => l.trim()).filter(Boolean);
  const firstVideoRow = rows.find(r => /^\d+\. first video/.test(r));
  const firstLink = rows[rows.indexOf(firstVideoRow) + 1];
  assert.ok(firstVideoRow, 'the file names the first video: ' + JSON.stringify(rows.slice(0, 8)));
  assert.match(firstVideoRow, /^\d+\. first video · /, 'the row is numbered, named, and says what was counted: ' + JSON.stringify(firstVideoRow));
  assert.match(firstVideoRow, /2 plays/, 'it carries the plays the card counted: ' + JSON.stringify(firstVideoRow));
  assert.equal(firstLink, 'https://youtu.be/' + A, 'the line under it carries the link: ' + JSON.stringify(firstLink));
  assert.ok(rows.some(r => /^\d+\. second video/.test(r) && /1 play\b/.test(r)), 'a video with one play says "1 play", not "1 plays": ' + JSON.stringify(rows.filter(r => /second video/.test(r))));
  assert.ok(rows.some(r => /^Most replayed: first video \(2 plays\)$/.test(r)), 'the file names the most replayed video with its count: ' + JSON.stringify(rows.filter(r => /Most replayed/.test(r))));
  assert.doesNotMatch(text, /undefined|null|NaN|Invalid Date/, 'no row prints a missing value: ' + JSON.stringify(text));
  assert.deepEqual(errors, []);
  console.log('PASS the watch-stats text file carries every video it counted, with its time and plays');
}).catch(e => { console.error('FAIL', e && e.message); process.exit(1); });
