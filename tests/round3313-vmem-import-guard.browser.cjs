// The whole-backup import copied the per-video memory (vmem) raw, while the passport
// import next door already checks a remembered speed (0.25x-2x) and volume before it
// writes. A backup carrying speed 100 made that video open at an impossible rate and
// saved it as the global speed; a volume of 250 printed "vol 250%" in the remembered
// line. A valid entry must still come through untouched, and junk ids must not land.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const backup = {
    app: 'hd-video-player', version: 2, queue: [], favourites: [], playlists: [],
    settings: { vmem: {
      abcdefghijk: { speed: 100, vol: 250, cc: 'yes', ccLang: 'en', intro: 12.7, qual: 'rainbow', skips: [[5, 9], [3], ['a', 'b'], [8, 2]], seen: 'junk', custom: 'kept' },
      toolongkey123: { speed: 1.5 },
      lmnopqrstuv: { speed: 1.5, vol: 55.4 }
    } }
  };
  const loaded = p.waitForEvent('load');
  await p.locator('#libImportFile').setInputFiles({ name: 'vmem-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  // A backup with no lists imports straight away; one with lists asks first.
  try { await p.locator('.vp-ask-card .vp-ask-row .chip').nth(1).click({ timeout: 2500 }); } catch (e) {}
  await loaded; await p.waitForFunction(() => window.__vpMainOk325);
  const vm = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-vmem.v1') || '{}'));
  assert.equal(vm.lmnopqrstuv.speed, 1.5, 'a valid speed must import');
  assert.equal(vm.lmnopqrstuv.vol, 55, 'a valid volume must import, rounded');
  assert.equal(vm.toolongkey123, undefined, 'a junk video id must not import');
  const bad = vm.abcdefghijk || {};
  assert.equal(bad.speed, undefined, 'speed 100 must not import');
  assert.equal(bad.vol, undefined, 'volume 250 must not import');
  assert.equal(bad.cc, undefined, 'a non-boolean caption flag must not import');
  assert.equal(bad.qual, undefined, 'an unknown quality must not import');
  assert.equal(bad.seen, undefined, 'a junk watched-parts string must not import');
  assert.equal(bad.intro, 12, 'a real intro point must survive');
  assert.equal(bad.ccLang, 'en', 'a real caption language must survive');
  assert.equal(bad.custom, 'kept', 'unknown fields stay untouched');
  assert.deepEqual(bad.skips, [[5, 9]], 'only real skip ranges survive');
  assert.deepEqual(errors, []);
  console.log('PASS the backup import cleans the per-video memory it writes');
}).catch(e => { console.error(e); process.exitCode = 1; });
