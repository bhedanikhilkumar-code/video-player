// GUARD-BUDGET: 120 s
// Round 17373 (w6): Y answers while nothing is open.
//
// The player's key handler returns early when nothing is open (`!lpActive319 && (!iframe || controls.hidden)`), so Y was
// a dead key before a video starts: measured at 390x844 with nothing playing, pressing Y showed nothing at all and the
// clipboard stayed empty, so "Load a video first, then copy its link." was never on screen. Round 10250 gave Q that
// treatment for the same early return and round 17366 gave it to E; Y answers there too now.
const assert = require('node:assert/strict');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
  });
  await boot();
  const said = () => p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  await p.keyboard.press('y');
  await p.waitForFunction(() => /Load a video first, then copy its link\./.test(((document.getElementById('vpToast') || {}).textContent || '')), null, { timeout: 8000 }).catch(() => {});
  const after = await said();
  assert.match(after, /Load a video first, then copy its link\./, 'Y answers the press while nothing is open (' + JSON.stringify(after) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS Y answers the press while nothing is open');
});
