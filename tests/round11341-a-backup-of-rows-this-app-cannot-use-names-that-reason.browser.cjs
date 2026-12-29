// Run: node tests/round11341-a-backup-of-rows-this-app-cannot-use-names-that-reason.browser.cjs
//
// Round 11341 (playlists lane): Import playlist reads two shapes - an .m3u and this app's own JSON backup - and the two
// halves of the chip disagreed about the same file: an .m3u whose rows were all unusable said "That file had no YouTube
// links.", while a JSON backup holding a named playlist whose rows were all unusable said "That file did not have a
// playlist." The file did have a playlist. It had no rows this app can use, which is a different reason and the one the
// other half already names. Two reasons, two of the app's own sentences.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = () => p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  const card = () => p.evaluate(() => ((document.getElementById('plMsg') || {}).textContent || '').trim());
  const store = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]'));
  const importFile = (name, body) => p.setInputFiles('#plImportFile', { name: name, mimeType: 'application/json', buffer: Buffer.from(body) });

  await seed();
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const before = await card();

  // A backup with a name and two rows, neither of which is an id this app can play.
  await importFile('trip.json', JSON.stringify({ name: 'Trip', items: [{ id: 'nope' }, { title: 'no id at all' }] }));
  let said = before;
  for (let i = 0; i < 40 && said === before; i++) { await p.waitForTimeout(100); said = await card(); }

  assert.equal(said, 'That file had no YouTube links.',
    'a named playlist whose rows are all unusable says that, not that the file had no playlist: ' + JSON.stringify(said));
  assert.equal(said.indexOf('did not have a playlist'), -1, 'and never blames the file for a playlist it carried');
  assert.deepEqual(await store(), [], 'nothing was added to the store');

  // The other reason keeps its own sentence: a file that is not a playlist at all.
  const before2 = await card();
  await importFile('notes.json', JSON.stringify({ hello: 'world' }));
  let said2 = before2;
  for (let i = 0; i < 40 && said2 === before2; i++) { await p.waitForTimeout(100); said2 = await card(); }
  assert.equal(said2, 'That file did not have a playlist.', 'a file that is not a playlist still says so: ' + JSON.stringify(said2));

  assert.deepEqual(errors, []);
  console.log('PASS a backup of rows this app cannot use names that reason, and a file that is not a playlist keeps its own');
}).catch(e => { console.error(e); process.exitCode = 1; });
