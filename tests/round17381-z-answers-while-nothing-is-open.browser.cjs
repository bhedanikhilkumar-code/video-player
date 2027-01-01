// GUARD-BUDGET: 120 s
// Round 17381 (w6): Z answers while nothing is open.
//
// The player's key handler returns early when nothing is open (`!lpActive319 && (!iframe || controls.hidden)`), so Z was
// a dead key before a video starts: measured at 390x844 with nothing playing, pressing Z showed nothing at all, so
// "Not playing from the queue - nothing to remove." was never on screen. Q got this in round 10250, E in round 17366 and
// Y in round 17373; Z answers there too now, and its answer takes the line like theirs.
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
  await p.keyboard.press('z');
  await p.waitForFunction(() => /Not playing from the queue - nothing to remove\./.test(((document.getElementById('vpToast') || {}).textContent || '')), null, { timeout: 8000 }).catch(() => {});
  const after = await said();
  assert.match(after, /Not playing from the queue - nothing to remove\./, 'Z answers the press while nothing is open (' + JSON.stringify(after) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS Z answers the press while nothing is open');
});
