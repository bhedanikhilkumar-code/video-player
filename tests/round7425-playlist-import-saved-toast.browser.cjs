// Round 7425: saving a playlist claimed success even when the device refused the write.
// Round 7345 made savePlaylists() report a failed write and swallow the card's next line, but
// the "Playlist saved" toast was fired regardless - on a full device the card said the save
// failed while the toast said it worked, and the list was gone at the next open. Both import
// readers (JSON and .m3u) and Save queue as playlist had it.
const assert = require('node:assert/strict');
require('/downloads/vp/tests/round538-harness.cjs')(async ({ p, boot, errors }) => {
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
  assert.match(msg2, /storage is full or blocked/, 'the card must keep the storage-full line after an import: ' + msg2);
  assert.deepEqual(errors, []);
  console.log('PASS a refused playlist save never toasts Playlist saved');
});
