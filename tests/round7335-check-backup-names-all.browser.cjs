// "Check backup" named queue, favourites, Watch later, playlists, moments, notes, history, stats,
// channels, ratings, lyrics, practice loops, downloads and settings - then stopped. A backup whose
// only saved content was the Recently removed bin, the lyrics sync or a per-channel speed, quality
// or volume showed no sign of it, although the export summary names every one of them.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const backup = {
    app: 'hd-video-player', version: 2,
    bin: [{ list: 'favs', at: Date.now() - 60000, item: { id: 'bk000000001', title: 'removed video' } }],
    lyricSync: { bk000000002: [1, 2, 3] },
    chanSpeeds: { somechannel: 1.25 },
    chanVols: { somechannel: 50 },
    chanQuals: { somechannel: 'hd720' }
  };
  const out = await p.evaluate(t => window.__vpCheckBackup(t), JSON.stringify(backup));
  assert.match(out, /Recently removed 1/, 'the checker names the Recently removed bin: ' + out.slice(0, 400));
  assert.match(out, /Lyrics sync 1/, 'the checker names the lyrics sync: ' + out.slice(0, 400));
  assert.match(out, /Channel speeds 1/, 'the checker names the channel speeds: ' + out.slice(0, 400));
  assert.match(out, /Channel volumes 1/, 'the checker names the channel volumes: ' + out.slice(0, 400));
  assert.match(out, /Channel qualities 1/, 'the checker names the channel qualities: ' + out.slice(0, 400));
  assert.deepEqual(errors, []);
  console.log('PASS Check backup names the bin, the lyrics sync and the per-channel maps');
}).catch(e => { console.error(e); process.exitCode = 1; });
