// Round 9002: libAnySaved5633 counted a playlist's videos but not the playlist itself, so a library of
// named-but-empty playlists read as nothing saved. A search that matched none of them was answered with
// "Nothing saved yet to search. Play or save a video first." - advice to fill a library the person has.
// A truly empty library still gets that line; a library with lists gets the ordinary miss.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const seed = (pls) => p.evaluate((lists) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify(lists));
    localStorage.setItem('vp-library.v1', JSON.stringify({ favs: [], queue: [], later: [], hist: [] }));
  }, pls);
  const line = async () => (await p.locator('#libSearchMsg').textContent()).trim();

  // Eight named lists, none holding a video: the library is not empty.
  const lists = [];
  for (let i = 1; i <= 8; i++) lists.push({ name: 'List ' + i, items: [], ts: i });
  await seed(lists);
  await boot();
  await p.fill('#libSearch', 'zzz');
  await p.waitForTimeout(700);
  assert.equal(await line(), 'Nothing matches. Try another word.', 'a library of named lists is not "nothing saved"');

  // A truly empty library keeps the line that tells the person how to fill it.
  await seed([]);
  await boot();
  await p.fill('#libSearch', 'zzz');
  await p.waitForTimeout(700);
  assert.equal(await line(), 'Nothing saved yet to search. Play or save a video first.', 'an empty library still says how to start');
  console.log('PASS a named playlist counts as saved, and an empty library still says how to start');
}).catch((e) => { console.error(e); process.exitCode = 1; });
