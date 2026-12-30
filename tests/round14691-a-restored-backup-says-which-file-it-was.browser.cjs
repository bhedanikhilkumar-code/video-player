// Run: node tests/round14691-a-restored-backup-says-which-file-it-was.browser.cjs
// Round 14691 (w14, post-restore truth): the app keeps the last restore's sentence in vp-lastrestore.v1 and shows it
// once after the reload that the settings restore forces (round 9413's design). Measured on the base: a list-only
// restore wrote {"at":..,"text":"","line":""} - the sentence never reached the record - so the card came back blank
// and the person could not read what had been restored, or from which file. This pins the three things that make the
// one show true: it happens for a list-only restore, it names the file restored last, and it happens only once.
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

  function fileWith(id, name) {
    // No settings block: the app does not reload itself, so the guard drives the reload and measures only the record.
    return { app: 'hd-video-player', version: 2, exportedAt: new Date().toISOString(),
      queue: [{ id: id, title: name }], favourites: [], later: [], playlists: [] };
  }
  async function restore(obj, name) {
    await p.evaluate(() => { const m = document.getElementById('libBackupMsg'); if (m) m.textContent = ''; });
    await p.locator('#libImportFile').setInputFiles({ name: name, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(obj), 'utf8') });
    await p.waitForTimeout(900);
    await p.evaluate(() => { const bg = document.getElementById('vpAskBg'); const ok = bg && bg.querySelector('.vp-ask-row button.chip:last-child'); if (ok) ok.click(); });
    await p.waitForFunction(() => /Imported/.test((document.getElementById('libBackupMsg') || {}).textContent || ''), null, { timeout: 20000 });
  }
  async function cardAfterReload() {
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1200);
    return await p.evaluate(() => ((document.getElementById('libBackupMsg') || {}).textContent || '').trim());
  }

  // 1. a list-only restore is still told, once, after the reload
  await restore(fileWith('aaaaaaaaaa1', 'Alpha one'), 'alpha.json');
  const said1 = await cardAfterReload();
  assert.match(said1, /Imported 1 queued/, 'the card says what the restore brought back: ' + JSON.stringify(said1));
  assert.match(said1, /alpha\.json/, 'and it names the file it came from: ' + JSON.stringify(said1));

  // 2. restore A, then B - the one show names B, never A
  await restore(fileWith('bbbbbbbbb01', 'Bravo one'), 'fileA.json');
  await cardAfterReload();
  await restore(fileWith('cccccccccc3', 'Charlie one'), 'fileB.json');
  const said2 = await cardAfterReload();
  assert.match(said2, /fileB\.json/, 'the show names the file restored last: ' + JSON.stringify(said2));
  assert.doesNotMatch(said2, /fileA\.json/, 'and not the one before it: ' + JSON.stringify(said2));

  // 3. round 9413's rule holds: the sentence is shown once, not on every open
  const said3 = await cardAfterReload();
  assert.doesNotMatch(said3, /Imported/, 'a second reload does not claim the same restore again: ' + JSON.stringify(said3));
});
