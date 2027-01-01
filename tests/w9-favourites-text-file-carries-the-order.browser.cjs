// Round 17375 (w9-notes): the Favourites text file carries every favourite in the order the list shows.
//
// The chip's toast says the file was saved; nothing pinned what the file carries. The list is a reading order a person
// keeps, so the file is the artefact: one numbered line per video, its name, and the link back - in the order the list
// shows them, with no row printing a missing value.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const A = 'dQw4w9WgXcQ', B = 'aaaaaaaaaaa';
  await p.evaluate(([A, B]) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], later: [], hist: [],
      favs: [{ id: A, title: 'first video' }, { id: B, title: 'second video' }]
    }));
  }, [A, B]);
  await boot();
  await p.waitForTimeout(1200);
  const [download] = await Promise.all([
    p.waitForEvent('download', { timeout: 20000 }),
    p.evaluate(() => { const b = document.getElementById('favTxtBtn'); if (!b) throw new Error('no Favourites text-file chip'); b.click(); })
  ]);
  const tmp = '/tmp/w9-fav-file-' + process.pid + '.txt';
  await download.saveAs(tmp);
  const text = fs.readFileSync(tmp, 'utf8');
  try { fs.unlinkSync(tmp); } catch (e) {}
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  assert.deepEqual(lines, ['1. first video', 'https://youtu.be/' + A, '2. second video', 'https://youtu.be/' + B],
    'the file numbers the list in the order it shows, each with its name and link: ' + JSON.stringify(lines));
  assert.doesNotMatch(text, /undefined|null|NaN/, 'no row prints a missing value: ' + JSON.stringify(text));
  assert.deepEqual(errors, []);
  console.log('PASS the Favourites text file carries every favourite in the order the list shows');
}).catch(e => { console.error('FAIL', e && e.message); process.exit(1); });
