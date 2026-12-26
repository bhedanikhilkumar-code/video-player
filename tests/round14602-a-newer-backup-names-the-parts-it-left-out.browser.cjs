// Run: node tests/round14602-a-newer-backup-names-the-parts-it-left-out.browser.cjs
// Round 14602 (w14, import/backup file robustness): a backup is the one file a person restores when everything else is
// gone, so the card's last word has to be true about the whole file. A file written by a newer build of the app carries
// lists and stores this build has never heard of. The merge takes the ones it knows and the card used to say only
// "Imported 1 queued, 0 favourites and 0 playlists." - a sentence that reads as a whole restore while the rest of the
// file was dropped in silence. Measured on the base: the file carried a watchParty list of two rows, none of it stored,
// and the card named none of it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => { window.vpConfirm = async () => true; });   // the import asks before it merges

  async function importFile(obj, name) {
    await p.evaluate(() => { const m = document.getElementById('libBackupMsg'); if (m) m.textContent = ''; });
    await p.locator('#libImportFile').setInputFiles({ name: name, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(obj), 'utf8') });
    // The settings restore reloads the page about 1.2 s later, so every sentence this import says is collected until the
    // card stops changing - the sentence has to be in one of them, and the reload is not allowed to be what hides it.
    const seen = [];
    for (let i = 0; i < 40; i++) {
      const t = await p.evaluate(() => { const el = document.getElementById('libBackupMsg'); return el ? (el.textContent || '').trim() : ''; }).catch(() => '');
      if (t && seen.indexOf(t) < 0) seen.push(t);
      if (t && /newer version of the app/.test(t)) break;
      await p.waitForTimeout(250);
    }
    return seen;
  }

  // 1. a file from a newer build: the lists it knows land, and the card names what it could not take
  const newer = {
    app: 'hd-video-player', version: 3, exportedAt: new Date().toISOString(),
    queue: [{ id: 'aaaaaaaaaa1', title: 'Q one' }], favourites: [], later: [], playlists: [],
    watchParty: [{ id: 'bbbbbbbbb01', title: 'Party one' }, { id: 'cccccccccc3', title: 'Party two' }]
  };
  const saidNewer = await importFile(newer, 'newer.json');
  const named = saidNewer.filter((t) => /newer version of the app/.test(t));
  assert.ok(named.length, 'the card names the parts of the file it could not take; it said ' + JSON.stringify(saidNewer));
  assert.ok(saidNewer.some((t) => /Imported 1 queued/.test(t)), 'and it still says what it did take: ' + JSON.stringify(saidNewer));
  const stored = await p.evaluate(() => Object.keys(localStorage).filter((k) => /watchparty/i.test(k)));
  assert.deepEqual(stored, [], 'the unknown list really is dropped - the sentence is about something');

  // 2. a file written by this build says nothing extra: the sentence is about the file's version, not about importing
  await p.evaluate(() => { localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] })); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => { window.vpConfirm = async () => true; });
  const own = {
    app: 'hd-video-player', version: 2, exportedAt: new Date().toISOString(),
    queue: [{ id: 'ddddddddd04', title: 'Own one' }], favourites: [], later: [], playlists: []
  };
  const saidOwn = await importFile(own, 'own.json');
  assert.ok(saidOwn.some((t) => /Imported 1 queued/.test(t)), "this build's own file imports: " + JSON.stringify(saidOwn));
  assert.ok(!saidOwn.some((t) => /newer version of the app/.test(t)), 'and it is not called a newer version: ' + JSON.stringify(saidOwn));
});
