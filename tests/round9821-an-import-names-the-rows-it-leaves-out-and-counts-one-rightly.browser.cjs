// Run: node tests/round9821-an-import-names-the-rows-it-leaves-out-and-counts-one-rightly.browser.cjs
// Round 9821 (playlists lane): the .m3u half of the import dropped a repeated link without a word while the JSON half
// counted its repeats, so one file of four rows gave two different accounts of what was left out; and both halves said
// "1 rows" (the .m3u half said "1 lines"). Both halves now name every row they leave out, in the sentence that agrees
// with the count.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify([]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const msg = () => p.evaluate(() => (document.getElementById('plMsg') || {}).textContent);
  const store = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]')
    .map((x) => x.name + ':' + x.items.map((i) => i.title || i.id).join('|')));
  const importFile = async (name, text) => {
    const path = '/tmp/' + name;
    fs.writeFileSync(path, text);
    await p.setInputFiles('#plImportFile', path);
    await p.waitForTimeout(700);
  };
  const m3u = (name, rows) => ['#EXTM3U', '#PLAYLIST:' + name].concat(rows).join('\n');

  // 1. four rows, one of them a repeat of the first
  await importFile('round9821-repeat.m3u', m3u('Trip', [
    '#EXTINF:-1,First', 'https://www.youtube.com/watch?v=aaaaaaaaaa1',
    '#EXTINF:-1,Second', 'https://youtu.be/bbbbbbbbb01',
    '#EXTINF:-1,First again', 'https://youtu.be/aaaaaaaaaa1',
    '#EXTINF:-1,Third', 'https://youtu.be/cccccccccc3'
  ]));
  assert.equal(await msg(), 'Imported playlist "Trip" with 3 videos. 1 row was not a video or was a repeat - skipped.',
    'the .m3u import names the repeated row it left out: ' + JSON.stringify(await msg()));

  // 2. one line that is not a link at all
  await importFile('round9821-one.m3u', m3u('One', [
    '#EXTINF:-1,Song', 'https://youtu.be/aaaaaaaaaa1',
    '#EXTINF:-1,Local', 'C:/Music/song.mp3'
  ]));
  assert.equal(await msg(), 'Imported playlist "One" with 1 video. 1 row was not a video or was a repeat - skipped.',
    'a single skipped row is counted as one row, not "1 lines": ' + JSON.stringify(await msg()));

  // 3. the JSON half of the same chip says the same thing about the same four rows
  await importFile('round9821-repeat.json', JSON.stringify({ name: 'TripJson', items: [
    { id: 'aaaaaaaaaa1', title: 'First' }, { id: 'bbbbbbbbb01', title: 'Second' },
    { id: 'aaaaaaaaaa1', title: 'First again' }, { id: 'cccccccccc3', title: 'Third' }] }));
  assert.equal(await msg(), 'Imported playlist "TripJson" with 3 videos. 1 row was not a video or was a repeat - skipped.',
    'the JSON import agrees with the .m3u one, and does not say "1 rows": ' + JSON.stringify(await msg()));

  // 4. two skipped rows still take the plural
  await importFile('round9821-two.m3u', m3u('Two', [
    '#EXTINF:-1,Song', 'https://youtu.be/aaaaaaaaaa1',
    '#EXTINF:-1,Local', 'C:/Music/song.mp3',
    '#EXTINF:-1,Other', 'D:/Music/other.mp3'
  ]));
  assert.equal(await msg(), 'Imported playlist "Two" with 1 video. 2 rows were not videos or were repeats - skipped.',
    'two rows take the plural sentence: ' + JSON.stringify(await msg()));

  assert.deepEqual(await store(), ['Trip:First|Second|Third', 'One:Song', 'TripJson:First|Second|Third', 'Two:Song'],
    'and every import kept the videos it did understand, without the repeats');
  console.log('PASS an import names the rows it leaves out, in the sentence that agrees with the count');
}).catch((e) => { console.error(e); process.exitCode = 1; });
