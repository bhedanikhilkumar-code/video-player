// Run: node tests/round7647-import-line-names-per-file-settings.browser.cjs
// Round 7647: the per-file speed, volume and equalizer stores ride the backup as raw keys and came back without a
// word in the restore result. They are named now, and only the ones that landed: the count is read from the store
// after the write, so a refused write leaves its line out. The second case refuses the speed write.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-tags.v1', JSON.stringify({ dQw4w9WgXcQ: ['music', 'old'], '9bZkp7q19f0': ['dance'] }));
    localStorage.setItem('vp-saved-searches.v1', JSON.stringify(['live set', 'guitar lesson']));
    localStorage.setItem('vp-scratch.v1', JSON.stringify('a free note about the day'));
  });
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [download] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const file = '/tmp/vp-perfile-7647.json';
  fs.copyFileSync(await download.path(), file);
  const exported = JSON.parse(fs.readFileSync(file, 'utf8'));
  const set = (exported.settings || {});
  assert.ok(set['vp-tags.v1'] && set['vp-saved-searches.v1'] && set['vp-scratch.v1'], 'the file carries the three stores: ' + JSON.stringify(Object.keys(set).filter(k => /tags|searches|scratch/.test(k))));
  const watch = async () => p.evaluate(() => {
    sessionStorage.removeItem('vpMsgs7647');
    new MutationObserver(() => {
      const el = document.getElementById('libBackupMsg');
      const t = (el && el.textContent) || '';
      if (t) sessionStorage.setItem('vpMsgs7647', t);
    }).observe(document.body, { childList: true, characterData: true, subtree: true });
  });
  const importFile = async () => { await watch(); await p.setInputFiles('#libImportFile', file); await p.waitForTimeout(2200); return p.evaluate(() => sessionStorage.getItem('vpMsgs7647') || ''); };
  // 1. all three land and all three are named with their counts
  await p.evaluate(() => { localStorage.removeItem('vp-tags.v1'); localStorage.removeItem('vp-saved-searches.v1'); localStorage.removeItem('vp-scratch.v1'); });
  await boot();
  const one = await importFile();
  assert.match(one, /Video tags restored: 2/, 'the result names the tagged videos; it said ' + JSON.stringify(one));
  assert.match(one, /Saved searches restored: 2/, 'and the saved searches; it said ' + JSON.stringify(one));
  assert.match(one, /Scratch pad restored\./, 'and the scratch pad; it said ' + JSON.stringify(one));
  // 2. the speed write is refused: its line must not appear, the other two must
  await p.evaluate(() => { localStorage.removeItem('vp-tags.v1'); localStorage.removeItem('vp-saved-searches.v1'); localStorage.removeItem('vp-scratch.v1'); });
  await boot();
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-tags.v1') throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
  });
  const two = await importFile();
  assert.ok(!/Video tags restored/.test(two), 'a refused tags write must not be announced; it said ' + JSON.stringify(two));
  assert.match(two, /Saved searches restored: 2/, 'the searches that did land are still named; it said ' + JSON.stringify(two));
  assert.match(two, /Scratch pad restored\./, 'and the scratch pad; it said ' + JSON.stringify(two));
  assert.deepEqual(errors, []);
  console.log('PASS the restore names the tags, saved searches and scratch pad it stored, and not the one it could not');
}).catch(e => { console.error(e); process.exitCode = 1; });
