// Run: node tests/round7643-vmem-cap-says-which-went.browser.cjs
// Round 7643: the per-video memory keeps 60 videos and dropped the oldest one's remembered speed and volume with
// no word, so a video watched last month came back at the default speed as if the app had never remembered it.
// Restoring a backup that carries more than the cap now says which video was forgotten, by name where it has one.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = {};
  for (let i = 1; i <= 61; i++) seed['vid' + String(i).padStart(8, '0')] = { speed: 1.5, vol: 40, ts: 1000 + i };
  await p.evaluate(s => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-vmem.v1', JSON.stringify(s));
  }, seed);
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [download] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const file = '/tmp/vp-vmem-cap-7643.json';
  fs.copyFileSync(await download.path(), file);
  const exported = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(Object.keys((exported.settings || {}).vmem || {}).length, 61, 'the file carries all 61 per-video memories');
  // restore it on a device with none, watching the toast the cap now raises
  await p.evaluate(() => localStorage.removeItem('vp-vmem.v1'));
  await boot();
  await p.evaluate(() => {
    sessionStorage.removeItem('vpToasts7643');
    let last = '';
    new MutationObserver(() => {
      const el = document.getElementById('vpToast');
      const t = (el && el.textContent) || '';
      if (t && t !== last) { last = t; sessionStorage.setItem('vpToasts7643', (sessionStorage.getItem('vpToasts7643') || '') + '\n' + t); }
    }).observe(document.body, { childList: true, characterData: true, subtree: true });
  });
  await p.setInputFiles('#libImportFile', file);
  await p.waitForTimeout(2500);
  const toasts = await p.evaluate(() => sessionStorage.getItem('vpToasts7643') || '');
  const kept = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('vp-vmem.v1') || '{}')).length);
  assert.equal(kept, 60, 'the cap still keeps 60 videos; the device holds ' + kept);
  assert.match(toasts, /Per-video memory is full at 60 videos - forgot the settings for vid00000001/, 'the toast must name the video it forgot; toasts were ' + JSON.stringify(toasts));
  assert.deepEqual(errors, []);
  console.log('PASS the per-video memory cap says which video it forgot');
}).catch(e => { console.error(e); process.exitCode = 1; });
