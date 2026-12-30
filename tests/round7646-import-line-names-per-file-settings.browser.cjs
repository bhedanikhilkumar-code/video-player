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
  assert.match(one, /3 more kinds of saved data restored\./, 'the three stores are counted in one clause; it said ' + JSON.stringify(one));
  const ledger = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null') || {}).text || '');
  assert.match(ledger, /Speed per file restored: 2/, 'the ledger names the per-file speeds; it holds ' + JSON.stringify(ledger));
  assert.match(ledger, /Volume per file restored: 1/, 'and the per-file volume; it holds ' + JSON.stringify(ledger));
  assert.match(ledger, /Equalizer per file restored: 1/, 'and the per-file equalizer; it holds ' + JSON.stringify(ledger));
  // 2. the speed write is refused: its line must not appear, the other two must
  await p.evaluate(() => { localStorage.removeItem('vp-lpspeeds.v1'); localStorage.removeItem('vp-lpvols.v1'); localStorage.removeItem('vp-lpeqs.v1'); });
  await boot();
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-lpspeeds.v1') throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
  });
  const two = await importFile();
  assert.match(two, /2 more kinds of saved data restored\./, 'a refused write drops the count by one; it said ' + JSON.stringify(two));
  const ledger2 = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null') || {}).text || '');
  assert.ok(!/Speed per file restored/.test(ledger2), 'a refused speed write must not be claimed; the ledger holds ' + JSON.stringify(ledger2));
  assert.match(ledger2, /Volume per file restored: 1/, 'the volume that did land is still named; it holds ' + JSON.stringify(ledger2));
  assert.match(ledger2, /Equalizer per file restored: 1/, 'and the equalizer; it holds ' + JSON.stringify(ledger2));
  assert.deepEqual(errors, []);
  console.log('PASS the restore counts the per-file speed, volume and equalizer it stored, names them in the ledger, and drops the refused one');
}).catch(e => { console.error(e); process.exitCode = 1; });
