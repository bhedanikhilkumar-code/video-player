// A backup's playlists were copied in as they came: a video listed twice inside one playlist landed
// twice on the new phone, while every other list the import merges (queue, favourites, Watch later,
// history) skips a video it already has. The playlist import drops repeats now.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([]));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate(() => { window.vpConfirm = null; });
  const backup = {
    app: 'hd-video-player', version: 2,
    playlists: [{ name: 'Twice over', items: [
      { id: 'aa000000001', title: 'one video' },
      { id: 'aa000000001', title: 'one video' },
      { id: 'bb000000002', title: 'another video' }
    ] }]
  };
  await p.locator('#libImportFile').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await p.evaluate(() => new Promise(r => setTimeout(r, 900)));
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]'));
  const pl = saved.find(x => /Twice over/.test(x.name));
  assert.ok(pl, 'the playlist landed: ' + JSON.stringify(saved.map(x => x.name)));
  assert.equal(pl.items.length, 2, 'the repeated video is in once: ' + JSON.stringify(pl.items.map(i => i.id)));
  assert.deepEqual(errors, []);
  console.log('PASS a backup playlist keeps one copy of a repeated video');
}).catch(e => { console.error(e); process.exitCode = 1; });
