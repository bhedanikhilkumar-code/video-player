// GUARD-BUDGET: 120 s
// Round 17389 (w6): I answers while nothing is open.
//
// The player's key handler returns early when nothing is open (`!lpActive319 && (!iframe || controls.hidden)`), so I was a
// dead key before a video starts: measured at 390x844 with nothing playing, pressing I showed nothing at all, so
// "Load a video first, then copy its title and link." was never on screen. Q got this in round 10250, E in 17366, Y in
// 17373 and Z in 17381; I answers there too now.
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
  await p.keyboard.press('i');
  await p.waitForFunction(() => /Load a video first, then copy its title and link\./.test(((document.getElementById('vpToast') || {}).textContent || '')), null, { timeout: 8000 }).catch(() => {});
  const after = await said();
  assert.match(after, /Load a video first, then copy its title and link\./, 'I answers the press while nothing is open (' + JSON.stringify(after) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS I answers the press while nothing is open');
});
