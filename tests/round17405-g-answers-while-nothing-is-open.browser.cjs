// GUARD-BUDGET: 120 s
// Round 17405 (w6): G answers while nothing is open.
//
// The player's key handler returns early when nothing is open (`!lpActive319 && (!iframe || controls.hidden)`), and G's
// branch in it answered nothing at all in that state (`else handled = false`), so pressing G before a video starts did
// nothing: measured at 390x844 with nothing playing, the line stayed as it was. The app already carries the sentence for
// this - "Load a video first." - and G says it now, the way Q (10250), E (17366), Y (17373), Z (17381), I (17389),
// U (17394), W (17397) and H (17402) answer there.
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
  await p.keyboard.press('g');
  await p.waitForFunction(() => /Load a video first\./.test(((document.getElementById('vpToast') || {}).textContent || '')), null, { timeout: 8000 }).catch(() => {});
  const after = await said();
  assert.match(after, /Load a video first\./, 'G answers the press while nothing is open (' + JSON.stringify(after) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS G answers the press while nothing is open');
});
