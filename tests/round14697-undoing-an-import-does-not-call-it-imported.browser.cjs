// Run: node tests/round14697-undoing-an-import-does-not-call-it-imported.browser.cjs
// Round 14697 (w14, post-restore truth): Undo last import puts the lists back and reloads, and that reload also runs the
// one-use show that repeats the last restore's sentence (round 9413). Measured on the base: after the undo the card said
// "Imported 2 queued, 0 favourites and 0 playlists." - the very import that had just been taken back - while the queue
// was already back to the row it held before. This pins the undo's own word after its reload, and the state behind it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'xxxxxxxxxx1', title: 'X one' }], favs: [{ id: 'ffffffffff2', title: 'F two' }], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.locator('#libExport').click()]);
  const file = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  file.queue = [{ id: 'aaaaaaaaaa1', title: 'A one' }, { id: 'bbbbbbbbb01', title: 'B one' }];
  file.favourites = [];
  file.playlists = [];

  await p.evaluate(() => { window.vpConfirm = async () => true; });
  const nav = p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => null);
  await p.locator('#libImportFile').setInputFiles({ name: 'other.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file), 'utf8') });
  await p.waitForTimeout(900);
  await p.evaluate(() => { const bg = document.getElementById('vpAskBg'); const ok = bg && bg.querySelector('.vp-ask-row button.chip:last-child'); if (ok) ok.click(); });
  await nav;
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1000);
  const imported = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map(x => x.id));
  assert.deepEqual(imported, ['xxxxxxxxxx1', 'aaaaaaaaaa1', 'bbbbbbbbb01'], 'the import merged its rows in: ' + JSON.stringify(imported));

  const nav2 = p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => null);
  await p.evaluate(() => { const b = document.getElementById('libUndoImport'); if (b && !b.hidden) b.click(); });
  await nav2;
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1500);
  const said = await p.evaluate(() => ((document.getElementById('libBackupMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  const queue = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map(x => x.id));
  assert.deepEqual(queue, ['xxxxxxxxxx1'], 'the undo really put the lists back: ' + JSON.stringify(queue));
  assert.match(said, /Import undone - the lists are back/, 'the card says the import was undone: ' + JSON.stringify(said));
  assert.doesNotMatch(said, /Imported \d+ queued/, 'and it does not call that undone import imported: ' + JSON.stringify(said));
});
