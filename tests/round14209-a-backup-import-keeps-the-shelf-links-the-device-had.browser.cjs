// Round 14209 (w3-storage): the media shelf rides the raw-key path of a backup import, which replaced the store -
// importing a backup onto a device that held links of its own took them with it and said nothing, while the result
// line read "Media shelf restored: N" as if the file had only added. Measured on the tip before the fix: five links on
// the device, three in the file, and the shelf held only the file's three afterwards. The shelf merges now, the way the
// archive has since round 10153 - the device's own links stay, the file's are added where there is room, and the ones
// that did not fit are named. The preview counts the shelf too, so a file that carries only links still asks first:
// before the fix that file imported with no dialog at all while the sentence it never got to say reads "Nothing
// changes until you confirm."
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const link = (n) => ({ url: 'https://media.example.test/' + n + '.mp4', name: n });
  const shelfNow = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-media-shelf346.v1') || '[]') || []).map((x) => x.name));
  const clean = () => p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
  });
  const setShelf = (rows) => p.evaluate((r) => { localStorage.setItem('vp-media-shelf346.v1', JSON.stringify(r)); }, rows);
  // one real export, taken once; each case only swaps the shelf block the file carries
  let baseFile = null;
  const fileWithShelf = async (rows) => {
    if (!baseFile) {
      await clean(); await setShelf([link('fileonly0')]);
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
    f.settings = { 'vp-media-shelf346.v1': rows };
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
        buttons: card ? [...card.querySelectorAll('button')].map((b) => (b.textContent || '').trim()) : [],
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

  // one export taken once, before any case sets up its own device: taking it inside a case would rewrite that device
  await fileWithShelf([link('seed')]);

  // 1. The device's own links stay, the file's are added, and the result line counts what landed.
  await clean(); await setShelf([link('d0'), link('d1'), link('d2'), link('d3'), link('d4')]);
  await boot();
  const before = await shelfNow();
  const dialog = await ask(await fileWithShelf([link('f0'), link('f1'), link('f2')]));
  assert.equal(dialog.open, true, 'a backup carrying shelf links asks before it changes the shelf: ' + JSON.stringify(dialog));
  assert.match(dialog.text, /Media shelf \+3/, 'the preview names the shelf links the file would add: ' + dialog.text);
  const said = await press('Import');
  const after = await shelfNow();
  assert.deepEqual(before, ['d0', 'd1', 'd2', 'd3', 'd4'], 'the device starts with its own five links: ' + before.join(','));
  assert.deepEqual(after.slice(0, 5), ['d0', 'd1', 'd2', 'd3', 'd4'], 'the links this device held are still there after the import: ' + after.join(','));
  assert.equal(after.length, 8, 'and the file\'s three were added: ' + after.join(','));
  assert.match(said, /Media shelf restored: 3\./, 'the result line counts the three the file added (' + said + ')');

  // 2. Cancel changes nothing.
  await clean(); await setShelf([link('d0'), link('d1'), link('d2'), link('d3'), link('d4')]);
  await boot();
  const cancelDialog = await ask(await fileWithShelf([link('f0'), link('f1'), link('f2')]));
  assert.equal(cancelDialog.open, true, 'the same file asks again on a fresh device');
  const cancelled = await press('Cancel');
  const kept = await shelfNow();
  assert.deepEqual(kept, ['d0', 'd1', 'd2', 'd3', 'd4'], 'Cancel leaves the shelf exactly as it was: ' + kept.join(','));
  assert.match(cancelled, /cancelled/i, 'and says nothing changed (' + cancelled + ')');

  // 3. A shelf with no room keeps what it holds and names the links from the file that did not fit.
  const eighteen = Array.from({ length: 18 }, (_, i) => link('d' + i));
  await clean(); await setShelf(eighteen);
  await boot();
  const fullDialog = await ask(await fileWithShelf([link('f0'), link('f1'), link('f2'), link('f3'), link('f4')]));
  assert.equal(fullDialog.open, true, 'a file that only partly fits still asks');
  assert.match(fullDialog.text, /media shelf is full at 20: 3/i, 'and the preview says how many will not fit: ' + fullDialog.text);
  const fullSaid = await press('Import');
  const full = await shelfNow();
  assert.equal(full.length, 20, 'the shelf stops at its own 20: ' + full.length);
  assert.deepEqual(full.slice(0, 18), eighteen.map((x) => x.name), 'every link the device held is still there: ' + full.join(','));
  assert.deepEqual(full.slice(18), ['f0', 'f1'], 'the two that fitted were added: ' + full.join(','));
  assert.match(fullSaid, /Media shelf restored: 2\./, 'the result line counts the two that landed (' + fullSaid + ')');
  assert.match(fullSaid, /media shelf is full at 20: 3/i, 'and names the three that did not fit (' + fullSaid + ')');
});
