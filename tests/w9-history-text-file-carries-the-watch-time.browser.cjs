// Round 17387 (w9-notes): the history text file carries every watched video, when it was watched, and what finished.
//
// The chip's toast says the file was saved; nothing pinned what the file carries. A person keeps that file to remember
// what they watched and when, so each row carries the name, the link back, the day and time it was watched, and the
// word for a video that was finished - and a video that was not finished does not carry it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const A = 'dQw4w9WgXcQ', B = 'aaaaaaaaaaa';
  const T1 = Date.UTC(2026, 11, 30, 10, 15), T2 = Date.UTC(2026, 11, 31, 18, 45);
  await p.evaluate(([A, B, T1, T2]) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], favs: [], later: [],
      hist: [{ id: A, title: 'first video', ts: T1, dur: 300 }, { id: B, title: 'second video', ts: T2, dur: 600, done: true }]
    }));
  }, [A, B, T1, T2]);
  await boot();
  await p.waitForTimeout(1200);
  const [download] = await Promise.all([
    p.waitForEvent('download', { timeout: 20000 }),
    p.evaluate(() => { const b = document.getElementById('histTxtBtn'); if (!b) throw new Error('no history text-file chip'); b.click(); })
  ]);
  const tmp = '/tmp/w9-hist-file-' + process.pid + '.txt';
  await download.saveAs(tmp);
  const text = fs.readFileSync(tmp, 'utf8');
  try { fs.unlinkSync(tmp); } catch (e) {}
  assert.ok(text.indexOf('1. first video') >= 0, 'the file numbers the first video: ' + JSON.stringify(text.slice(0, 160)));
  assert.ok(text.indexOf('https://youtu.be/' + A) >= 0, 'and carries its link');
  assert.match(text, /Watched [^\n]+, \d{1,2}:\d{2}/, 'the row says when it was watched: ' + JSON.stringify(text));
  assert.ok(text.indexOf('2. second video') >= 0, 'the file numbers the second video');
  const rows = text.split(/\n\n/).map(r => r.trim()).filter(Boolean);
  assert.equal(rows.length, 2, 'one row per watched video: ' + JSON.stringify(rows));
  assert.doesNotMatch(rows[0], /Finished/, 'a video that was not finished does not say it was: ' + JSON.stringify(rows[0]));
  assert.match(rows[1], /Finished/, 'a finished video says so: ' + JSON.stringify(rows[1]));
  assert.doesNotMatch(text, /undefined|null|NaN|Invalid Date/, 'no row prints a missing value: ' + JSON.stringify(text));
  assert.deepEqual(errors, []);
  console.log('PASS the history text file carries every watched video, when it was watched, and what finished');
}).catch(e => { console.error('FAIL', e && e.message); process.exit(1); });
