// GUARD-BUDGET: 120 s
// Round 17402 (w6): H answers while nothing is open.
//
// The player's key handler returns early when nothing is open (`!lpActive319 && (!iframe || controls.hidden)`), so H was a
// dead key before a video starts: measured at 390x844 with nothing playing, pressing H showed nothing at all, so
// "Favourites keeps YouTube videos." was never on screen. Q got this in round 10250, E in 17366, Y in 17373, Z in 17381,
// I in 17389, U in 17394 and W in 17397; H answers there too now, and its answer takes the line.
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
  await p.keyboard.press('h');
  await p.waitForFunction(() => /Favourites keeps YouTube videos\./.test(((document.getElementById('vpToast') || {}).textContent || '')), null, { timeout: 8000 }).catch(() => {});
  const after = await said();
  assert.match(after, /Favourites keeps YouTube videos\./, 'H answers the press while nothing is open (' + JSON.stringify(after) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS H answers the press while nothing is open');
});
