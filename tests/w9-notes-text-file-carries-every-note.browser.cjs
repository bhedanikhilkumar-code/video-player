// Round 17363 (w9-notes): the notes text file carries every note, under the video it belongs to.
//
// The chip's toast says how many notes went into the file (round 16627); nothing pinned what the file carries. A
// person opens it in a notes app, so the file is the artefact: the video's name, the link back, the note itself, and
// a separator a person can see between one video and the next.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const A = 'dQw4w9WgXcQ', B = 'aaaaaaaaaaa';
  await p.evaluate(([A, B]) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: A, title: 'first video' }, { id: B, title: 'second video' }], favs: [], later: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ [A]: 'the first note', [B]: 'the second note' }));
  }, [A, B]);
  await boot();
  await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
  await p.evaluate(() => { const r = document.querySelector('#queueList .lib-open'); if (r) r.click(); });
  await p.waitForTimeout(1500);
  const [download] = await Promise.all([
    p.waitForEvent('download', { timeout: 20000 }),
    p.evaluate(() => { const b = document.getElementById('noteTxtBtn'); if (!b) throw new Error('no notes text-file chip'); b.click(); })
  ]);
  const tmp = '/tmp/w9-notes-file-' + process.pid + '.txt';
  await download.saveAs(tmp);
  const text = fs.readFileSync(tmp, 'utf8');
  try { fs.unlinkSync(tmp); } catch (e) {}
  for (const [id, title, note] of [[A, 'first video', 'the first note'], [B, 'second video', 'the second note']]) {
    assert.ok(text.indexOf(title) >= 0, 'the file names ' + title + ': ' + JSON.stringify(text.slice(0, 120)));
    assert.ok(text.indexOf('https://youtu.be/' + id) >= 0, 'the file links back to ' + id);
    assert.ok(text.indexOf(note) >= 0, 'the file carries the note under ' + title);
  }
  assert.match(text, /----/, 'the videos are separated by something a person can see: ' + JSON.stringify(text));
  assert.doesNotMatch(text, /undefined|null|NaN/, 'no row prints a missing value: ' + JSON.stringify(text));
  assert.deepEqual(errors, []);
  console.log('PASS the notes text file carries every note under the video it belongs to');
}).catch(e => { console.error('FAIL', e && e.message); process.exit(1); });
