// GUARD-BUDGET: 75 s - measured 21 s alone on 2026-12-22, and it waits for the video fixture to open and the event to land. Raised to 75 s on 2026-12-27 (Round 14791, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// Failing-first: with the dispatch removed it stops at "the local event fired 0 time(s) for one file open, not once".
// Round 13342 (w6): a file opened from the device arms the ambient effects through vp-local-video-ready, exactly once, without
// waking the listeners that read a library id.
//
// The finding behind it: vp-video-loaded is dispatched in one place only, inside loadVideo() - the app's own open-from-library
// path - so a file opened from the device never armed the dream orbs, the curtains or the title card. The fix is a scoped
// second event, not a bare dispatch: thirty-five listeners hang on the library event and four of them read curId.
const assert = require('node:assert/strict');
const video = require('./round548-video-fixture.cjs');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const before = await p.evaluate(() => {
    window.__sawLocal = 0; window.__sawLib = 0;
    document.addEventListener('vp-local-video-ready', () => { window.__sawLocal++; });
    document.addEventListener('vp-video-loaded', () => { window.__sawLib++; });
    return { library: localStorage.getItem('vp-library.v1') || '', local: window.__vpSourceLocal12980 };
  });
  await p.locator('#lpFile').setInputFiles(video());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.waitForTimeout(1500);
  const after = await p.evaluate(() => ({
    local: window.__sawLocal,
    lib: window.__sawLib,
    library: localStorage.getItem('vp-library.v1') || '',
    sourceLocal: window.__vpSourceLocal12980,
    title: (document.getElementById('infoTitle') || {}).textContent || '',
  }));
  assert.ok(after.title.trim().length > 0, 'the file opened with no title, so the event is being measured before the file is in');
  assert.equal(after.local, 1, 'the local event fired ' + after.local + ' time(s) for one file open, not once');
  assert.equal(after.lib, 0, 'a file open still dispatched vp-video-loaded, so the library listeners ran against a file with no id');
  assert.equal(after.library, before.library, 'a file open changed the library store, which it must not');
  assert.equal(after.sourceLocal, true, 'a file open left the lock-screen source flag saying this is a library video');
  console.log('a file open arms vp-local-video-ready exactly once, leaves the library alone and marks the source local');
});
