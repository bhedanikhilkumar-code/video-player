// Round 7425: saving a playlist claimed success even when the device refused the write.
// Round @N@ (playlists lane): this file could not run at all until now - it required the harness by an absolute path
// from another machine, so it died at require() before a single assertion, and the import half had drifted onto the save
// half's sentence. Both are fixed here and round@N@ keeps it loadable.
// Round 7345 made savePlaylists() report a failed write and swallow the card's next line, but
// the "Playlist saved" toast was fired regardless - on a full device the card said the save
// failed while the toast said it worked, and the list was gone at the next open. Both import
// readers (JSON and .m3u) and Save queue as playlist had it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const watch = async (ms) => {
    let hit = '', seen = [];
    for (let i = 0; i < ms / 50; i++) {
      const t = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
      if (t && seen.indexOf(t) < 0) seen.push(t);
      if (/Playlist saved/.test(t)) hit = t;
      await p.waitForTimeout(50);
    }
    return { hit, seen };
  };

  // 1. Save queue as playlist on a device that refuses the write.
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'qsv7425aaaa', title: 'Q one' }, { id: 'qsv7425bbbb', title: 'Q two' }], favs: [], later: [] }));
  });
  await boot();
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-playlists.v1') throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
    document.getElementById('plName').value = 'Queue mix';
  });
  await p.locator('#plSaveBtn').click();
  const one = await watch(1200);
  const msg1 = await p.evaluate(() => document.getElementById('plMsg').textContent);
  assert.equal(one.hit, '', 'Save queue as playlist must not toast "Playlist saved" when the write was refused; saw ' + JSON.stringify(one.hit) + ' in ' + JSON.stringify(one.seen.slice(0, 3)));
  assert.match(msg1, /storage is full or blocked/, 'the card must keep the storage-full line: ' + msg1);

  // 2. Import playlist (JSON) on the same device.
  const list = { app: 'hd-video-player', type: 'playlist', version: 1, name: 'Study mix', items: [{ id: 'imp7425aaaa', title: 'One' }, { id: 'imp7425bbbb', title: 'Two' }] };
  await p.locator('#plImportFile').setInputFiles({ name: 'playlist.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(list)) });
  const two = await watch(1500);
  const msg2 = await p.evaluate(() => document.getElementById('plMsg').textContent);
  assert.equal(two.hit, '', 'Import playlist must not toast "Playlist saved" when the write was refused; saw ' + JSON.stringify(two.hit));
  // Round @N@ (playlists lane): this half pinned the SAVE path's sentence. The save half above says "Could not save:
  // browser storage is full or blocked..." and the import half says "Could not save. Device storage may be full." - pinning
  // one against the other's words is how a guard goes quiet, and nobody could see it because the file could not load.
  // Round 12435: the match pinned the sentence's own words, so improving it turned this guard red. What the guard is for is
  // that the card keeps a refusal line after an import rather than going quiet or claiming a save, so it matches the shape
  // of a refusal - a "Could not save" line - and the sentence stays the app's to change.
  assert.match(msg2, /Could not save/, 'the card must keep a refusal line after an import: ' + msg2);
  assert.deepEqual(errors, []);
  console.log('PASS a refused playlist save never toasts Playlist saved');
});
