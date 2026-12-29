// Round 9915 (w18): "Undo last import" put the whole device back as it was before the import, and it did it by
// removing every key the record did not carry - so a favourite another tab saved after the import was gone, and the
// toast said only "Import undone - reloading…". The wording was true and the amount was wrong: the undo reverted
// stores the import never wrote.
//
// The other tab's save goes through the app's own path (the auto-favourite that follows a play count, round 338), so
// this guard measures the undo alone.
//
// Two cases, because a fix that simply refuses every undo must not pass:
//   case 1  the library changed after the import  -> the undo leaves it alone, the other tab's favourite survives,
//           and the app says it kept what was saved after the import.
//   case 2  nothing changed after the import      -> the undo still puts the library back as it was (no library).
//
// Mutation check: write the record back whole (the round-435 restore) and case 1 loses the favourite.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  await boot();
  const fresh = async () => {
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, autoFav338: 2 }));
      // The other tab's save is the auto-favourite, and that fires on the play count it has for the video.
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 5, videos: { bbbbbbbbbbb: { secs: 5, plays: 2 } }, days: {} }));
    });
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(900);
  };
  const BACKUP = JSON.stringify({ queue: [{ id: 'aaaaaaaaaaa', title: 'Zebra' }], favourites: [], history: [] });
  const lib = (pg) => pg.evaluate(() => {
    const raw = localStorage.getItem('vp-library.v1');
    if (raw === null) return { queue: [], favs: [], raw: null };
    try { const L = JSON.parse(raw); return { queue: (L.queue || []).map((x) => x.title || x.id), favs: (L.favs || []).map((x) => x.id), raw }; }
    catch (e) { return { queue: ['ERR'], favs: ['ERR'], raw }; }
  });
  const importIn = async (pg) => {
    await pg.evaluate(() => { window.vpConfirm = async () => true; });
    const nav = pg.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 25000 }).catch(() => null);
    await pg.locator('#libImportFile').setInputFiles({ name: 'seed.json', mimeType: 'application/json', buffer: Buffer.from(BACKUP, 'utf8') });
    await nav;
    await pg.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).catch(() => null);
    await pg.waitForTimeout(1200);
  };
  const undoIn = async (pg) => {
    const nav = pg.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 25000 }).catch(() => null);
    await pg.evaluate(() => { const b = document.querySelector('#libUndoImport'); if (b) b.click(); });
    await nav;
    // The line is shown once, after the reload the undo forces, and it does not wait for the app to finish booting.
    await pg.waitForFunction(() => /kept/i.test((document.querySelector('#libBackupMsg') || {}).textContent || ''), null, { timeout: 15000 }).catch(() => null);
    await pg.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).catch(() => null);
    await pg.waitForTimeout(400);
  };

  // case 1: something was saved after the import, in a store the import wrote.
  await fresh();
  await importIn(p);
  assert.deepEqual((await lib(p)).queue, ['Zebra'], 'the import seeded the queue');

  const B = await c.newPage();
  B.on('pageerror', () => {});
  await B.goto(origin + '/?cb=9915', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(900);
  const added = await B.evaluate(() => { if (typeof window.__vpAutoFav338 !== 'function') return 'no hook'; window.__vpAutoFav338('bbbbbbbbbbb'); return 'called'; });
  assert.equal(added, 'called', 'the other tab can save a favourite: ' + added);
  await B.waitForTimeout(800);
  assert.deepEqual((await lib(B)).favs, ['bbbbbbbbbbb'], 'the other tab favourite is stored');

  await undoIn(p);
  const after = await lib(p);
  assert.ok(after.queue.indexOf('Zebra') !== -1,
    'the library changed after the import, so the undo leaves it alone and the imported video is still there: ' + JSON.stringify(after));
  assert.deepEqual(after.favs, ['bbbbbbbbbbb'],
    'and the favourite the other tab saved after the import is still there: ' + JSON.stringify(after));
  const said = await p.evaluate(() => (document.querySelector('#libBackupMsg') || {}).textContent || '');
  assert.match(said, /kept/i, 'and the app says it kept what was saved after the import: ' + JSON.stringify(said));
  await B.close();

  // case 2: nothing changed after the import, so the undo is still a whole undo.
  await fresh();
  await importIn(p);
  assert.deepEqual((await lib(p)).queue, ['Zebra'], 'the second import seeded the queue');
  await undoIn(p);
  const ctl = await p.evaluate(() => localStorage.getItem('vp-library.v1'));
  assert.equal(ctl, null, 'an undo with nothing saved since puts the library back as it was before the import: ' + String(ctl));

  console.log('PASS the import undo keeps what was saved after it (' + JSON.stringify(after) + ') and still undoes when nothing was');
}).catch((e) => { console.error(e); process.exitCode = 1; });
