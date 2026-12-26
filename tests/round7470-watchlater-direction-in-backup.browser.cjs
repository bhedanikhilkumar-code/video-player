// Run: node tests/round7470-watchlater-direction-in-backup.browser.cjs
// Round 7470: the Watch later sort chips remember the direction they applied in vp-ldir5655.v1 (round 5655), a user
// choice like the favourites direction and the other sort memories, but neither hand-kept list in the backup
// named it, so a restore on a new phone brought the Watch later list back with both chips reset. It rides the backup now.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const KEY = 'vp-ldir5655.v1';
const SEED = { plays: 'most', rate: 'best' };
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate((seed) => { localStorage.setItem('vp-ldir5655.v1', JSON.stringify(seed)); }, SEED);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const dl = p.waitForEvent('download');
  await p.click('#libExport');
  const data = JSON.parse(fs.readFileSync(await (await dl).path(), 'utf8'));
  const settings = (data && data.settings) || {};
  assert.deepEqual(settings[KEY], SEED, 'the backup must carry the Watch later sort direction; settings keys were ' + JSON.stringify(Object.keys(settings)));
  await p.evaluate((k) => localStorage.removeItem(k), KEY);
  await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  await p.waitForFunction((k) => localStorage.getItem(k) !== null, KEY, { timeout: 8000 });
  const back = await p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
  assert.deepEqual(back, SEED, 'the import must restore the direction whole');
  assert.deepEqual(errors, []);
  console.log('PASS the Watch later sort direction rides the backup both ways');
}).catch(e => { console.error(e); process.exitCode = 1; });
