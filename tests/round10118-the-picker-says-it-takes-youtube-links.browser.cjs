// Round 10118: the file picker accepts .txt, .md, .csv, .m3u and .m3u8, so it invites a file that is not a list of
// YouTube links. The button that opens it said "Add links from a text file", and the only place that named YouTube was
// the paste box's placeholder - which a person sees after they have already chosen the file. A person whose four-line
// file adds two rows then reads "Added 2 to the queue." with nothing to explain the other two lines. The picker's own
// label says what it takes, before the pick.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
  });
  await boot();
  const label = await p.evaluate(() => {
    const el = document.getElementById('queueTxtImportBtn');
    return el ? el.textContent.trim() : null;
  });
  assert.ok(label, 'the file picker button exists');
  assert.match(label, /YouTube/, 'the button names what it takes before the person picks a file: ' + JSON.stringify(label));
  assert.deepEqual(errors, []);
  console.log('PASS the file picker says it takes YouTube links');
}).catch(error => { console.error(error); process.exitCode = 1; });
