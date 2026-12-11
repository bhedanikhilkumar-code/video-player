// Run: node tests/round7646-import-line-names-per-file-settings.browser.cjs
// Round 7646: the per-file speed, volume and equalizer stores ride the backup as raw keys and came back without a
// word in the restore result. They are named now, and only the ones that landed: the count is read from the store
// after the write, so a refused write leaves its line out. The second case refuses the speed write.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-lpspeeds.v1', JSON.stringify({ dQw4w9WgXcQ: 1.25, '9bZkp7q19f0': 1.5 }));
    localStorage.setItem('vp-lpvols.v1', JSON.stringify({ dQw4w9WgXcQ: 60 }));
    localStorage.setItem('vp-lpeqs.v1', JSON.stringify({ dQw4w9WgXcQ: { bass: 3 } }));
  });
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [download] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const file = '/tmp/vp-perfile-7646.json';
  fs.copyFileSync(await download.path(), file);
  const exported = JSON.parse(fs.readFileSync(file, 'utf8'));
  const raw = (exported.settings || {}).rawKeys || {};
  assert.ok(raw['vp-lpspeeds.v1'] && raw['vp-lpvols.v1'] && raw['vp-lpeqs.v1'], 'the file carries the three per-file stores: ' + JSON.stringify(Object.keys(raw)));
  const watch = async () => p.evaluate(() => {
    sessionStorage.removeItem('vpMsgs7646');
    new MutationObserver(() => {
      const el = document.getElementById('libBackupMsg');
      const t = (el && el.textContent) || '';
      if (t) sessionStorage.setItem('vpMsgs7646', t);
    }).observe(document.body, { childList: true, characterData: true, subtree: true });
  });
  const importFile = async () => { await watch(); await p.setInputFiles('#libImportFile', file); await p.waitForTimeout(2200); return p.evaluate(() => sessionStorage.getItem('vpMsgs7646') || ''); };
  // 1. all three land and all three are named with their counts
  await p.evaluate(() => { localStorage.removeItem('vp-lpspeeds.v1'); localStorage.removeItem('vp-lpvols.v1'); localStorage.removeItem('vp-lpeqs.v1'); });
  await boot();
  const one = await importFile();
  assert.match(one, /Speed per file restored: 2/, 'the result names the per-file speeds; it said ' + JSON.stringify(one));
  assert.match(one, /Volume per file restored: 1/, 'and the per-file volume; it said ' + JSON.stringify(one));
  assert.match(one, /Equalizer per file restored: 1/, 'and the per-file equalizer; it said ' + JSON.stringify(one));
  // 2. the speed write is refused: its line must not appear, the other two must
  await p.evaluate(() => { localStorage.removeItem('vp-lpspeeds.v1'); localStorage.removeItem('vp-lpvols.v1'); localStorage.removeItem('vp-lpeqs.v1'); });
  await boot();
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-lpspeeds.v1') throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
  });
  const two = await importFile();
  assert.ok(!/Speed per file restored/.test(two), 'a refused speed write must not be announced; it said ' + JSON.stringify(two));
  assert.match(two, /Volume per file restored: 1/, 'the volume that did land is still named; it said ' + JSON.stringify(two));
  assert.match(two, /Equalizer per file restored: 1/, 'and the equalizer; it said ' + JSON.stringify(two));
  assert.deepEqual(errors, []);
  console.log('PASS the restore names the per-file speed, volume and equalizer it stored, and not the one it could not');
}).catch(e => { console.error(e); process.exitCode = 1; });
