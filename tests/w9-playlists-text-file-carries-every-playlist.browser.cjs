// Round 17366 (w9-notes): the all-playlists text file carries every playlist under its own name.
//
// The chip's toast says the file was saved; nothing pinned what the file carries. A person opens it in a notes app or
// moves it to another device, so the file is the artefact: each playlist under the name the app shows, its videos
// numbered in the order they play, each with its link, and a separator a person can see between one playlist and the
// next. The names are read through the same customName the app shows, so a renamed video is not written under its old
// title (rounds 10093, 11791, 11800, 11813).
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const A = 'dQw4w9WgXcQ', B = 'aaaaaaaaaaa';
  await p.evaluate(([A, B]) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: A, title: 'first video' }, { id: B, title: 'second video' }],
      favs: [], later: [], hist: []
    }));
    // the playlists live in their own store, as an array of {name, items}
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'Morning', items: [{ id: A, title: 'first video' }, { id: B, title: 'second video' }] },
      { name: 'Evening', items: [{ id: B, title: 'second video' }] }
    ]));
  }, [A, B]);
  await boot();
  await p.waitForTimeout(1200);
  const [download] = await Promise.all([
    p.waitForEvent('download', { timeout: 20000 }),
    p.evaluate(() => { const b = document.getElementById('plAllTxtBtn'); if (!b) throw new Error('no playlists text-file chip'); b.click(); })
  ]);
  const tmp = '/tmp/w9-pl-file-' + process.pid + '.txt';
  await download.saveAs(tmp);
  const text = fs.readFileSync(tmp, 'utf8');
  try { fs.unlinkSync(tmp); } catch (e) {}
  assert.ok(text.indexOf('Morning') >= 0, 'the file names the first playlist: ' + JSON.stringify(text.slice(0, 120)));
  assert.ok(text.indexOf('Evening') >= 0, 'the file names the second playlist');
  assert.ok(text.indexOf('1. first video') >= 0, 'the first playlist numbers its first video: ' + JSON.stringify(text));
  assert.ok(text.indexOf('2. second video') >= 0, 'and numbers the second one');
  assert.ok(text.indexOf('1. second video') >= 0, 'the second playlist numbers its own first video');
  assert.ok(text.indexOf('https://youtu.be/' + A) >= 0 && text.indexOf('https://youtu.be/' + B) >= 0, 'every row carries its link');
  assert.match(text, /----/, 'the playlists are separated by something a person can see: ' + JSON.stringify(text));
  assert.doesNotMatch(text, /undefined|null|NaN/, 'no row prints a missing value: ' + JSON.stringify(text));
  assert.deepEqual(errors, []);
  console.log('PASS the all-playlists text file carries every playlist under its own name');
}).catch(e => { console.error('FAIL', e && e.message); process.exit(1); });
