// Round 14269 (w3-storage): the saved media positions and the media collections ride the same raw-key path of a
// backup import that the media shelf did before round 14209 - the file's rows replace the store, so a device that
// held positions and collections of its own lost them to the import and was told nothing. Measured on the tip before
// the fix: two positions and one collection on the device, three positions and two collections in the file, and after
// the import the device held only the file's rows, while the result line read "Saved media positions restored: 3.
// Media collections restored: 2." as if they had only been added. The preview counted neither store, so a file that
// carried only these imported with no dialog at all.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const pos = (n, t) => ({ url: 'https://media.example.test/' + n + '.mp4', time: t, duration: 600 });
  const coll = (id, name, link) => ({ id: id, name: name, items: [{ url: 'https://media.example.test/' + link + '.mp4', name: link }] });
  const stores = () => p.evaluate(() => {
    const g = (k) => { try { return JSON.parse(localStorage.getItem(k) || '[]') || []; } catch (e) { return []; } };
    return {
      positions: g('vp-media-progress347.v1').map((x) => x.url.split('/').pop().replace('.mp4', '')),
      collections: g('vp-media-collections349.v1').map((x) => x.name),
    };
  });
  const clean = () => p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
  });
  const seed = (positions, collections) => p.evaluate((d) => {
    localStorage.setItem('vp-media-shelf346.v1', JSON.stringify([{ url: 'https://media.example.test/shelf.mp4', name: 'shelf' }]));
    localStorage.setItem('vp-media-progress347.v1', JSON.stringify(d.positions));
    localStorage.setItem('vp-media-collections349.v1', JSON.stringify(d.collections));
  }, { positions, collections });
  // one real export, taken once, before any case sets up its own device
  let baseFile = null;
  const fileWith = async (positions, collections) => {
    if (!baseFile) {
      await clean();
      await seed([pos('seedpos', 10)], [coll('cseed', 'Seed set', 'seed')]);
      await boot();
      await p.evaluate(() => {
        window.__cap = null;
        URL.createObjectURL = function (b) { try { b.text().then(function (t) { window.__cap = t; }); } catch (e) {} return 'blob:captured'; };
        HTMLAnchorElement.prototype.click = function () {};
      });
      await p.evaluate(() => document.getElementById('libExport').click());
      await p.waitForFunction(() => window.__cap !== null, null, { timeout: 20000 });
      baseFile = JSON.parse(await p.evaluate(() => window.__cap));
    }
    const f = JSON.parse(JSON.stringify(baseFile));
    f.queue = []; f.queuePos = null; f.favourites = []; f.later = []; f.playlists = []; f.history = [];
    f.moments = {}; f.notes = {}; f.lyrics = {}; f.lyricSync = {}; f.practiceLoops = {}; f.channels = [];
    f.ratings = {}; f.dlHistory = []; f.bin = []; f.stats = null;
    f.settings = {};
    if (positions.length) f.settings['vp-media-progress347.v1'] = positions;
    if (collections.length) f.settings['vp-media-collections349.v1'] = collections;
    return JSON.stringify(f);
  };
  const ask = async (text) => {
    await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text, 'utf8') });
    await p.waitForTimeout(2500);
    return p.evaluate(() => {
      const card = document.querySelector('#vpAskBg .vp-ask-card');
      return {
        open: !!(card && card.offsetParent !== null),
        text: card ? (card.innerText || card.textContent || '').replace(/\s+/g, ' ').trim() : '',
      };
    });
  };
  const press = async (label) => {
    const ok = await p.evaluate((want) => {
      const card = document.querySelector('#vpAskBg .vp-ask-card');
      if (!card) return false;
      const b = [...card.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === want);
      if (!b) return false;
      b.click(); return true;
    }, label);
    assert.ok(ok, 'the preview offers ' + label);
    await p.waitForTimeout(3000);
    return p.evaluate(() => ((document.getElementById('libBackupMsg') || {}).textContent || '').trim());
  };

  await fileWith([], []);

  // 1. The device's own positions and collections stay; the file's are added.
  await clean();
  await seed([pos('dpos0', 5), pos('dpos1', 6)], [coll('cd0', 'Device set', 'd')]);
  await boot();
  const dialog = await ask(await fileWith([pos('fpos0', 11), pos('fpos1', 12), pos('fpos2', 13)], [coll('cf0', 'File set A', 'a'), coll('cf1', 'File set B', 'b')]));
  assert.equal(dialog.open, true, 'a backup carrying media positions and collections asks before it changes them: ' + JSON.stringify(dialog));
  assert.match(dialog.text, /Media positions \+3/, 'the preview names the positions the file would add: ' + dialog.text);
  assert.match(dialog.text, /Media collections \+2/, 'the preview names the collections the file would add: ' + dialog.text);
  const said = await press('Import');
  const after = await stores();
  assert.deepEqual(after.positions.slice(0, 2), ['dpos0', 'dpos1'], 'the positions this device held are still there: ' + after.positions.join(','));
  assert.equal(after.positions.length, 5, 'and the file\'s three were added: ' + after.positions.join(','));
  assert.deepEqual(after.collections.slice(0, 1), ['Device set'], 'the collection this device held is still there: ' + after.collections.join(','));
  assert.equal(after.collections.length, 3, 'and the file\'s two were added: ' + after.collections.join(','));
  assert.match(said, /Saved media positions restored: 3\./, 'the result line counts the positions the file added (' + said + ')');
  assert.match(said, /Media collections restored: 2\./, 'and the collections it added (' + said + ')');

  // 2. Cancel changes nothing.
  await clean();
  await seed([pos('dpos0', 5), pos('dpos1', 6)], [coll('cd0', 'Device set', 'd')]);
  await boot();
  const cancelDialog = await ask(await fileWith([pos('fpos0', 11), pos('fpos1', 12)], [coll('cf0', 'File set A', 'a')]));
  assert.equal(cancelDialog.open, true, 'the same file asks again on a fresh device');
  const cancelled = await press('Cancel');
  const kept = await stores();
  assert.deepEqual(kept.positions, ['dpos0', 'dpos1'], 'Cancel leaves the positions exactly as they were: ' + kept.positions.join(','));
  assert.deepEqual(kept.collections, ['Device set'], 'and the collections: ' + kept.collections.join(','));
  assert.match(cancelled, /cancelled/i, 'and says nothing changed (' + cancelled + ')');

  // 3. A device already at the caps keeps what it holds and names what did not fit.
  const manyPos = Array.from({ length: 18 }, (_, i) => pos('d' + i, 10 + i));
  const manyColl = Array.from({ length: 7 }, (_, i) => coll('cd' + i, 'Device set ' + i, 'd' + i));
  await clean();
  await seed(manyPos, manyColl);
  await boot();
  const fullDialog = await ask(await fileWith(
    [pos('f0', 30), pos('f1', 31), pos('f2', 32), pos('f3', 33), pos('f4', 34)],
    [coll('cf0', 'File set A', 'a'), coll('cf1', 'File set B', 'b'), coll('cf2', 'File set C', 'c')]
  ));
  assert.equal(fullDialog.open, true, 'a file that only partly fits still asks');
  assert.match(fullDialog.text, /media positions are full at 20: 3/i, 'the preview says how many positions will not fit: ' + fullDialog.text);
  assert.match(fullDialog.text, /media collections are full at 8: 2/i, 'and how many collections: ' + fullDialog.text);
  const fullSaid = await press('Import');
  const full = await stores();
  assert.equal(full.positions.length, 20, 'the positions stop at their own 20: ' + full.positions.length);
  assert.deepEqual(full.positions.slice(0, 18), manyPos.map((x) => x.url.split('/').pop().replace('.mp4', '')), 'every position the device held is still there: ' + full.positions.join(','));
  assert.deepEqual(full.positions.slice(18), ['f0', 'f1'], 'the two that fitted were added: ' + full.positions.join(','));
  assert.equal(full.collections.length, 8, 'the collections stop at their own 8: ' + full.collections.length);
  assert.deepEqual(full.collections.slice(0, 7), manyColl.map((x) => x.name), 'every collection the device held is still there: ' + full.collections.join(','));
  assert.deepEqual(full.collections.slice(7), ['File set A'], 'the one that fitted was added: ' + full.collections.join(','));
  assert.match(fullSaid, /Saved media positions restored: 2\./, 'the result line counts the positions that landed (' + fullSaid + ')');
  assert.match(fullSaid, /Media collections restored: 1\./, 'and the collection that landed (' + fullSaid + ')');
});
