// Run: node tests/round10070-the-check-counts-what-the-reader-keeps.browser.cjs
// Round 10070: round 10007 taught Check backup to name the media shelf, the saved media positions and the media
// collections. It counted the rows the file held. The import does not keep every row: the shelf reader refuses a row
// without a usable http(s) link (and any YouTube link), the positions reader refuses a position within three seconds of
// the end, and a collection with no readable link is dropped whole. So a file of rows the readers refuse checked as
// "Media shelf 2 - Media positions 1 - Media collections 1" and restored none of them - round 8229's class, a promise
// the import cannot keep, one layer out from the sentence itself.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const base = { app: 'hd-video-player', version: 2, exportedAt: new Date().toISOString(),
    queue: [], favourites: [], later: [], playlists: [], history: [], stats: null, channels: [], chanSpeeds: {},
    chanQuals: {}, chanVols: {}, chanCcs: {}, ratings: {}, lyrics: {}, lyricSync: {}, dlHistory: [], bin: [] };
  const refused = '/tmp/round10070-refused.json';
  fs.writeFileSync(refused, JSON.stringify(Object.assign({}, base, { settings: {
    'vp-media-shelf346.v1': [{ url: 'https://www.youtube.com/watch?v=aaaaaaaaaaa' }, { url: 'not a link' }],
    'vp-media-progress347.v1': [{ url: 'https://example.com/a.mkv', time: 100, duration: 101 }],
    'vp-media-collections349.v1': [{ id: 'c1', name: 'empty', items: [] }]
  } })));
  const kept = '/tmp/round10070-kept.json';
  fs.writeFileSync(kept, JSON.stringify(Object.assign({}, base, { settings: {
    'vp-media-shelf346.v1': [{ url: 'https://example.com/one.mkv', name: 'one' }],
    'vp-media-progress347.v1': [{ url: 'https://example.com/a.mkv', time: 30, duration: 600 }],
    'vp-media-collections349.v1': [{ id: 'c1', name: 'set', items: [{ url: 'https://example.com/a.mkv' }] }]
  } })));
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await boot();
  const check = async file => { await p.setInputFiles('#libCheckFile', file); await p.waitForTimeout(1200); return p.evaluate(() => (document.getElementById('libBackupMsg') || {}).textContent || ''); };

  const bad = await check(refused);
  assert.doesNotMatch(bad, /Media shelf/, 'a shelf the reader keeps nothing from is not named as a count: ' + JSON.stringify(bad));
  assert.doesNotMatch(bad, /Media positions/, 'a position the reader refuses is not named: ' + JSON.stringify(bad));
  assert.doesNotMatch(bad, /Media collections/, 'a collection with nothing readable is not named: ' + JSON.stringify(bad));

  const good = await check(kept);
  assert.match(good, /Media shelf 1\b/, 'a row the reader keeps is still named: ' + JSON.stringify(good));
  assert.match(good, /Media positions 1\b/, 'a position the reader keeps is still named: ' + JSON.stringify(good));
  assert.match(good, /Media collections 1\b/, 'a collection the reader keeps is still named: ' + JSON.stringify(good));

  assert.deepEqual(errors, []);
  console.log('PASS the check counts the rows the readers keep, and still names the ones they do');
}).catch(e => { console.error(e); process.exitCode = 1; });
