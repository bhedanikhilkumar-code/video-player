// Round 16719 (w11): the typed subtitle timing box has a one-minute ceiling in each direction. Typing a number past it
// applied the ceiling and said nothing - the line reported the number the app had chosen as if it were the one typed,
// while the chips on the same row say "The subtitle timing is already at its limit. (+60.0 s)" when they hit it.
// Measured on the base with a thirty-second file and four cues: typing 90 read "Subtitles shifted by +60.0 s." and the
// box rewrote the 90 to 60. After the fix the same press names the limit and the value it settled on.
// GUARD-BUDGET: 90 s
// Run: NODE_PATH=/workspace/vp-test-tools/node_modules node tests/round16719-typed-timing-says-the-limit.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));
const SHORT = path.resolve(__dirname, 'round9218-thirty-seconds.mp4');
const CUES = path.resolve(__dirname, 'cues9527.vtt');

require('./round538-harness.cjs')(async ({ p }) => {
  const st = () => p.evaluate(() => ({
    sync: ((document.getElementById('lpSubSyncMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    typed: ((document.getElementById('lpSubTypedIn') || {}).value || ''),
  }));
  const set = async (v) => {
    await p.evaluate((x) => {
      const i = document.getElementById('lpSubTypedIn');
      i.value = x;
      i.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('lpSubTypedGo').click();
    }, String(v));
    await p.waitForTimeout(600);
    return st();
  };
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.evaluate(() => { const k = document.getElementById('langOfferEn'); if (k) k.click(); });
  await p.waitForTimeout(300);
  await p.setInputFiles('#lpFile', [SHORT]);
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.duration > 20; }, null, { timeout: 25000 });
  await p.waitForTimeout(500);
  await p.setInputFiles('#lpSubFile', [CUES]);
  await p.waitForTimeout(1200);

  const over = await set(90);
  assert.match(over.sync, /^Subtitles shifted by \+60\.0 s\./, 'the ceiling is still what gets applied - got ' + JSON.stringify(over.sync));
  assert.match(over.sync, /The subtitle timing is already at its limit\. \(\+60\.0 s\)/,
    'a typed number past the ceiling says so, in the chips own words - got ' + JSON.stringify(over.sync));
  assert.equal(over.typed, '60', 'and the box shows the value it settled on - got ' + JSON.stringify(over.typed));

  const under = await set(-90);
  assert.match(under.sync, /^Subtitles shifted by -60\.0 s\./, 'the other direction still stops at the ceiling - got ' + JSON.stringify(under.sync));
  assert.match(under.sync, /The subtitle timing is already at its limit\. \(-60\.0 s\)/,
    'and it says so there too - got ' + JSON.stringify(under.sync));

  const inside = await set(5);
  assert.match(inside.sync, /^Subtitles shifted by \+5\.0 s\./, 'a number inside the range still shifts - got ' + JSON.stringify(inside.sync));
  assert.doesNotMatch(inside.sync, /at its limit/,
    'and a number inside the range says nothing about a limit - got ' + JSON.stringify(inside.sync));
  console.log('round16719: the typed subtitle timing says when the number hit the limit');
});
