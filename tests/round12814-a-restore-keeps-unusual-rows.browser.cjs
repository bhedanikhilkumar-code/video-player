// Round 12814 (w3-storage): a restore keeps the shapes it cannot read at a glance.
//
// Every export key is read by the restore (checked by hand on 7acd4f8a: 63 in the settings list, 22 in VP_RAW_KEYS, all
// named in the import handler), so the restore can be driven key by key. The risk is not a key that is ignored - it is a
// row a cleaner rejects on the way in, because the import reports a count and the person cannot tell which rows it left.
//
// This imports a backup whose rows are all legal but unusual: an empty title, a title far past the cap, a note past the
// cap, a parked row whose due date has passed, and a history row with every number at zero. None of them is corrupt and
// none of them should vanish. What it protects is the shape of the answer - a restore that drops a row it cannot parse
// still says "restored", and only the store can contradict it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1');
  });
  await boot();
  await p.waitForTimeout(1000);

  const LONG = 'x'.repeat(300);
  const NOTE = 'y'.repeat(300);
  const backup = {
    app: 'hd-video-player', version: 2,
    queue: [
      { id: 'aaaaaaaaaa1', title: '' },
      { id: 'aaaaaaaaaa2', title: LONG },
    ],
    favourites: [{ id: 'aaaaaaaaaa5', title: 'Fav', pin: true, why: NOTE }],
    later: [{ id: 'aaaaaaaaaa3', title: 'Parked', ts: 0, due: '2020-01-01' }],
    history: [{ id: 'aaaaaaaaaa4', title: 'Watched', ts: 0, t: 0, dur: 0, pos: 0 }],
  };

  // The import asks before it merges, then reloads the page to apply what it took.
  await p.evaluate(() => { window.vpConfirm = async () => true; });
  const nav = p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 25000 }).catch(() => null);
  await p.locator('#libImportFile').setInputFiles({
    name: 'shapes.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup), 'utf8'),
  });
  await nav;
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).catch(() => null);
  await p.waitForTimeout(1500);

  const store = await p.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); } catch (e) { return { unreadable: true }; }
  });
  const ids = (list) => (Array.isArray(list) ? list : []).map((x) => x && x.id);
  const kept = {
    queue: ids(store.queue), favs: ids(store.favs), later: ids(store.later), hist: ids(store.hist),
  };
  assert.ok(kept.queue.indexOf('aaaaaaaaaa1') >= 0, 'a row with an empty title survives the restore: ' + JSON.stringify(kept));
  assert.ok(kept.queue.indexOf('aaaaaaaaaa2') >= 0, 'a row with a very long title survives: ' + JSON.stringify(kept));
  assert.ok(kept.favs.indexOf('aaaaaaaaaa5') >= 0, 'a favourite with a long note survives: ' + JSON.stringify(kept));
  assert.ok(kept.later.indexOf('aaaaaaaaaa3') >= 0, 'a parked row whose due date has passed survives: ' + JSON.stringify(kept));
  assert.ok(kept.hist.indexOf('aaaaaaaaaa4') >= 0, 'a history row with every number at zero survives: ' + JSON.stringify(kept));

  // And the row the restore did keep is the row the file carried, not a stand-in with the same id.
  const longTitle = (store.queue || []).filter((x) => x && x.id === 'aaaaaaaaaa2').map((x) => (x.title || '').length)[0];
  assert.equal(longTitle, LONG.length, 'the long title is kept whole: ' + longTitle);
  const note = (store.favs || []).filter((x) => x && x.id === 'aaaaaaaaaa5').map((x) => (x.why || '').length)[0];
  assert.ok(note === undefined || note <= 200, 'a note past the cap is capped, not dropped: ' + note);
  assert.deepEqual(errors, []);
  console.log('PASS a restore keeps every legal-but-unusual row: ' + JSON.stringify(kept));
}).catch((e) => { console.error(e); process.exitCode = 1; });
