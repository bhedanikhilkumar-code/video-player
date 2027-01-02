// Round NNNN (w9-notes): a note that has a line of dashes survives the notes file round trip.
//
// The notes file joins its blocks with a line of dashes and the importer splits on any line of four or more, so a note
// whose own text had such a line was cut in two on the way back in. Measured with the app's own parser on the base:
// "line one\n----\nline two" came back as "line one", and with two such notes the second lost its tail too.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const A = 'dQw4w9WgXcQ', B = 'aaaaaaaaaaa', C = 'bbbbbbbbbbb';
  const DASH_NOTE = 'line one\n----\nline two';
  const DASH_NOTE_2 = 'alpha\n----\nomega';
  await p.evaluate(([A, B, C, n1, n2]) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: A, title: 'first video' }, { id: B, title: 'second video' }, { id: C, title: 'third video' }], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ [A]: n1, [B]: n2, [C]: 'plain note' }));
  }, [A, B, C, DASH_NOTE, DASH_NOTE_2]);
  await boot();
  await p.waitForTimeout(1500);
  const [download] = await Promise.all([
    p.waitForEvent('download', { timeout: 20000 }),
    p.evaluate(() => { const b = document.getElementById('noteTxtBtn'); if (!b) throw new Error('no notes text-file chip'); b.click(); })
  ]);
  const tmp = '/tmp/w9-x11-' + process.pid + '.txt';
  await download.saveAs(tmp);
  const text = fs.readFileSync(tmp, 'utf8');
  try { fs.unlinkSync(tmp); } catch (e) {}
  const got = await p.evaluate((t) => window.__vpParseNotesFile(t), text);
  const by = {};
  got.forEach((it) => { by[it.id] = it.note; });
  assert.equal(by[A], DASH_NOTE, 'the note with a line of dashes comes back whole: ' + JSON.stringify(by[A]));
  assert.equal(by[B], DASH_NOTE_2, 'the second such note comes back whole: ' + JSON.stringify(by[B]));
  assert.equal(by[C], 'plain note', 'a plain note still round-trips: ' + JSON.stringify(by[C]));
  // a file written before this change carries no escapes and must read exactly as it did
  const oldFormat = await p.evaluate(() => window.__vpParseNotesFile('video one\nhttps://youtu.be/dQw4w9WgXcQ\nolder note\n\n----\n\nvideo two\nhttps://youtu.be/aaaaaaaaaaa\nsecond older'));
  assert.deepEqual(oldFormat.map((x) => x.note), ['older note', 'second older'], 'a file written before the change still reads: ' + JSON.stringify(oldFormat));
  assert.deepEqual(errors, []);
  console.log('PASS a note with a line of dashes survives the notes file round trip, and an older file still reads');
}).catch(e => { console.error('FAIL', e && e.message); process.exit(1); });
