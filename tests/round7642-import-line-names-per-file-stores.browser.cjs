// Run: node tests/round7642-import-line-names-per-file-stores.browser.cjs
// Round 7642: the restore result named the lists, notes, moments, history and the rest, but a per-file memory
// and a chapters list rode the backup and came back silently - after a restore there was no way to tell whether
// a video's remembered speed or its chapters made it. Both are named now, counted from the stored copy after
// the write, so a refused write cannot claim them: the second case refuses the chapters write and the line must
// still name the per-file memory and must not claim chapters.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  // a real backup, exported by the app from a profile that holds one per-file memory and one chapters list
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-vmem.v1', JSON.stringify({ dQw4w9WgXcQ: { speed: 1.5, vol: 40, ts: 1700000000000 } }));
    localStorage.setItem('vp-chapters.v1', JSON.stringify({ dQw4w9WgXcQ: [{ t: 0, name: 'intro' }, { t: 60, name: 'part two' }] }));
  });
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [download] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const file = '/tmp/vp-import-7642.json';
  fs.copyFileSync(await download.path(), file);
  const exported = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.ok(exported.settings && exported.settings.vmem, 'the exported file carries the per-file memory');
  assert.ok(exported.settings['vp-chapters.v1'], 'and the chapters list');
  // the import result is written and then the page reloads to apply it, so collect it in sessionStorage
  const watch = async () => p.evaluate(() => {
    sessionStorage.removeItem('vpMsgs7642');
    const el = document.getElementById('libBackupMsg');
    new MutationObserver(() => { sessionStorage.setItem('vpMsgs7642', (sessionStorage.getItem('vpMsgs7642') || '') + '\n' + el.textContent); }).observe(el, { childList: true, characterData: true, subtree: true });
  });
  const said = async () => p.evaluate(() => sessionStorage.getItem('vpMsgs7642') || '');
  const importFile = async () => { await watch(); await p.setInputFiles('#libImportFile', file); await p.waitForTimeout(2200); return said(); };
  // 1. both stores land and both are named
  await p.evaluate(() => { localStorage.removeItem('vp-vmem.v1'); localStorage.removeItem('vp-chapters.v1'); });
  await boot();
  const one = await importFile();
  assert.match(one, /Per-file memories restored: 1/, 'the result must name the per-file memory it stored; it said ' + JSON.stringify(one));
  assert.match(one, /Chapters restored: 1/, 'and the chapters list; it said ' + JSON.stringify(one));
  // 2. the chapters write is refused: the line must not claim it, and must still name the memory
  await p.evaluate(() => { localStorage.removeItem('vp-vmem.v1'); localStorage.removeItem('vp-chapters.v1'); });
  await boot();
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-chapters.v1') throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
  });
  const two = await importFile();
  assert.ok(!/Chapters restored/.test(two), 'a refused chapters write must not be announced; it said ' + JSON.stringify(two));
  assert.match(two, /Per-file memories restored: 1/, 'the memory that did land is still named; it said ' + JSON.stringify(two));
  assert.deepEqual(errors, []);
  console.log('PASS the restore names the per-file memory and the chapters list, and claims neither when the write is refused');
}).catch(e => { console.error(e); process.exitCode = 1; });
