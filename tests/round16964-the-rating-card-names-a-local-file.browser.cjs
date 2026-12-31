// Round 16964 (w11): the stars are keyed by the video id, so a local file has no rating - but the refusal said "Load a
// video first, then rate it." while a video was open in the player. Measured with a local file loaded: tapping a star
// answered "Load a video first, then rate it." and nothing was stored. A local file gets its own sentence now; with
// nothing open at all the old one is still right.
// GUARD-BUDGET: 120 s
// Run: NODE_PATH=/workspace/vp-test-tools/node_modules node tests/round16964-the-rating-card-names-a-local-file.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));
const SHORT = path.resolve(__dirname, 'round9218-thirty-seconds.mp4');

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const dismiss = async () => {
    await p.evaluate(() => { const b = document.querySelector('#lp360 .lp360-pick[data-lg="en"]'); if (b && b.getClientRects().length) b.click(); });
    await p.waitForTimeout(400);
  };
  const star = async (n) => {
    await p.evaluate((n) => { const s = document.querySelectorAll('.rate-star')[n - 1]; if (s) s.click(); }, n);
    await p.waitForTimeout(600);
    return p.evaluate(() => ({
      toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
      rated: Object.keys(localStorage).filter((k) => /rate/i.test(k)).map((k) => localStorage.getItem(k)).join('|'),
    }));
  };

  // 1. A local file open: the star names the real reason.
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await dismiss();
  await p.setInputFiles('#lpFile', [SHORT]);
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 20000 });
  await p.waitForTimeout(500);
  const local = await star(4);
  assert.match(local.toast, /Ratings are for videos opened from a link/, 'a local file is told the truth - got ' + JSON.stringify(local));
  assert.equal(local.rated, '', 'and nothing is stored for it - got ' + JSON.stringify(local.rated));

  // 2. Negative: with nothing open at all the old sentence is still the right one.
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await dismiss();
  const none = await star(4);
  assert.match(none.toast, /Load a video first, then rate it/, 'with nothing open the old sentence stays - got ' + JSON.stringify(none));
  assert.deepEqual(errors, []);
  console.log('round16964: the rating card names a local file honestly');
});
