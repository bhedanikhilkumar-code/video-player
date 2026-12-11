// Run: node tests/round7648-import-line-names-per-file-settings.browser.cjs
// Round 7648: the palette picks, restore points and offline inbox ride the backup and came back without a
// word in the restore result. They are named now, and only the ones that landed: the count is read from the store
// after the write, so a refused write leaves its line out. The second case refuses the speed write.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-pal-recent.v1', JSON.stringify(['sec:library', 'act:theme']));
    localStorage.setItem('vp-pal-pins.v1', JSON.stringify(['act:theme']));
    localStorage.setItem('vp-restorepoints.v1', JSON.stringify([{ ts: 1700000000000, kind: 'manual', d: { queue: [{ id: 'aaa00000001', title: 'one' }], favs: [], later: [], playlists: [] } }]));
    localStorage.setItem('vp-offline-links.v1', JSON.stringify([{ id: 'bbb00000002', at: Date.now() }]));
  });
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [download] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const file = '/tmp/vp-perfile-7648.json';
  fs.copyFileSync(await download.path(), file);
  const exported = JSON.parse(fs.readFileSync(file, 'utf8'));
  const set = (exported.settings || {});
  assert.ok(set['vp-pal-recent.v1'] && set['vp-pal-pins.v1'] && set['vp-restorepoints.v1'] && set['vp-offline-links.v1'], 'the file carries the four stores: ' + JSON.stringify(Object.keys(set).filter(k => /pal-|restorepoints|offline-links/.test(k))));
  const watch = async () => p.evaluate(() => {
    sessionStorage.removeItem('vpMsgs7648');
    new MutationObserver(() => {
      const el = document.getElementById('libBackupMsg');
      const t = (el && el.textContent) || '';
      if (t) sessionStorage.setItem('vpMsgs7648', t);
    }).observe(document.body, { childList: true, characterData: true, subtree: true });
  });
  const importFile = async () => { await watch(); await p.setInputFiles('#libImportFile', file); await p.waitForTimeout(2200); return p.evaluate(() => sessionStorage.getItem('vpMsgs7648') || ''); };
  // 1. all three land and all three are named with their counts
  await p.evaluate(() => { ['vp-pal-recent.v1', 'vp-pal-pins.v1', 'vp-restorepoints.v1', 'vp-offline-links.v1'].forEach(k => localStorage.removeItem(k)); });
  await boot();
  const one = await importFile();
  assert.match(one, /Palette picks restored: 3/, 'the result names the palette picks (two recent plus one pinned); it said ' + JSON.stringify(one));
  assert.match(one, /Restore points restored: 1/, 'and the restore point; it said ' + JSON.stringify(one));
  assert.match(one, /Links saved while offline restored: 1/, 'and the offline link; it said ' + JSON.stringify(one));
  // 2. the speed write is refused: its line must not appear, the other two must
  await p.evaluate(() => { ['vp-pal-recent.v1', 'vp-pal-pins.v1', 'vp-restorepoints.v1', 'vp-offline-links.v1'].forEach(k => localStorage.removeItem(k)); });
  await boot();
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-restorepoints.v1') throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
  });
  const two = await importFile();
  assert.ok(!/Restore points restored/.test(two), 'a refused restore-point write must not be announced; it said ' + JSON.stringify(two));
  assert.match(two, /Palette picks restored: 3/, 'the palette picks that did land are still named; it said ' + JSON.stringify(two));
  assert.match(two, /Links saved while offline restored: 1/, 'and the offline link; it said ' + JSON.stringify(two));
  assert.deepEqual(errors, []);
  console.log('PASS the restore names the palette picks, restore points and offline links it stored, and not the one it could not');
}).catch(e => { console.error(e); process.exitCode = 1; });
