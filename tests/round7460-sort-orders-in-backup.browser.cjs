// Run: node tests/round7460-sort-orders-in-backup.browser.cjs
// Round 7460: the four newer sort-order memories (vp-hsort5654.v1, vp-lensort5645.v1, vp-qsort5648.v1,
// vp-sortaz5646.v1) are user choices like vp-favsort.v1 and its siblings, but neither the export list nor
// the import list named them, so a restore on a new phone brought every list back with its sort chip reset.
// The backup carries them now and the import puts them back, cleaned on both sides.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const SEED = {
  'vp-hsort5654.v1': { hist: 'plays' },
  'vp-lensort5645.v1': { later: 'short', fav: 'long' },
  'vp-qsort5648.v1': { q: 'za', len: 'short' },
  'vp-sortaz5646.v1': { later: 'az' }
};
const KEYS = Object.keys(SEED);
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate((seed) => { Object.keys(seed).forEach(function (k) { localStorage.setItem(k, JSON.stringify(seed[k])); }); }, SEED);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const dl = p.waitForEvent('download');
  await p.click('#libExport');
  const download = await dl;
  const data = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  const settings = (data && data.settings) || {};
  KEYS.forEach(function (k) {
    assert.deepEqual(settings[k], SEED[k], 'the backup must carry ' + k + '; settings keys were ' + JSON.stringify(Object.keys(settings)));
  });
  await p.evaluate((keys) => { keys.forEach(function (k) { localStorage.removeItem(k); }); }, KEYS);
  await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  await p.waitForFunction((keys) => {
    try { return keys.every(function (k) { return localStorage.getItem(k) !== null; }); } catch (e) { return false; }
  }, KEYS, { timeout: 8000 });
  const back = await p.evaluate((keys) => {
    var o = {}; keys.forEach(function (k) { o[k] = JSON.parse(localStorage.getItem(k)); }); return o;
  }, KEYS);
  assert.deepEqual(back, SEED, 'the import must restore every sort order whole');
  assert.deepEqual(errors, []);
  console.log('PASS the four sort orders ride the backup both ways');
}).catch(e => { console.error(e); process.exitCode = 1; });
