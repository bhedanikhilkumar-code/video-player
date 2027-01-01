// Round 16518 (w11): a loop that stops on its own stopped wherever the timeupdate tick found it, up to a quarter second past
// B. Measured on the base (app-3.46f1089448) with the thirty-second fixture: Play once over a 0:04-0:08 loop came to rest at
// 8.32 s, and a 3-pass drill over a 0:10-0:12 loop at 12.40 s, while the loop line read "B 0:08" and "B 0:12". The finish
// path's own comment promises the player "stops on B". After the fix both stops land on B.
// GUARD-BUDGET: 100 s
// Run: NODE_PATH=/workspace/vp-test-tools/node_modules node tests/round16518-a-loop-that-stops-stops-on-b.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));
const FILE = path.resolve(__dirname, 'round9218-thirty-seconds.mp4');

require('./round538-harness.cjs')(async ({ p }) => {
  const now = () => p.evaluate(() => ({
    t: Number(((document.getElementById('lpVideo') || {}).currentTime || 0).toFixed(2)),
    paused: !!(document.getElementById('lpVideo') || {}).paused,
    msg: (document.getElementById('lpLoopMsg') || {}).textContent || '',
    hasA: !!document.getElementById('lpSetA'),
  }));
  const setEnds = async (a, b) => {
    for (let i = 0; i < 8; i++) {
      await p.evaluate((x) => { const v = document.getElementById('lpVideo'); v.pause(); v.currentTime = x; }, a);
      await p.waitForTimeout(300);
      await p.evaluate(() => { const el = document.getElementById('lpSetA'); if (el) el.click(); });
      await p.waitForTimeout(300);
      await p.evaluate((x) => { const v = document.getElementById('lpVideo'); v.currentTime = x; }, b);
      await p.waitForTimeout(300);
      await p.evaluate(() => { const el = document.getElementById('lpSetB'); if (el) el.click(); });
      await p.waitForTimeout(350);
      const s = await now();
      if (s.msg.indexOf('B 0:' + String(b).padStart(2, '0')) > 0) return s.msg;
    }
    const s = await now();
    throw new Error('the loop never took its two ends ' + a + '-' + b + ' (button there: ' + s.hasA + '): ' + JSON.stringify(s.msg));
  };
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.evaluate(() => { const k = document.getElementById('langOfferEn'); if (k) k.click(); });
  await p.waitForTimeout(300);
  await p.setInputFiles('#lpFile', [FILE]);
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.duration > 0; }, null, { timeout: 20000 });

  // 1. Play once over 0:04-0:08 comes to rest on B
  assert.match(await setEnds(4, 8), /B 0:08/, 'premise: the loop ends at 0:08');
  await p.evaluate(() => { const b = document.getElementById('lpPlayOnce7567'); if (b) b.click(); });
  await p.waitForFunction(() => !!(document.getElementById('lpVideo') || {}).paused, null, { timeout: 20000 })
    .catch(() => { throw new Error('Play once never stopped the file'); });
  const once = await now();
  assert.equal(once.paused, true, 'Play once stopped the file');
  assert.ok(Math.abs(once.t - 8) <= 0.05,
    'Play once comes to rest on B, the end the passage was framed to - got ' + once.t + ' s for a loop ending at 0:08');

  // 2. a three-pass drill over 0:10-0:12 comes to rest on B
  await p.evaluate(() => { const b = document.getElementById('lpLoopClear'); if (b) b.click(); });
  await p.waitForTimeout(300);
  assert.match(await setEnds(10, 12), /B 0:12/, 'premise: the second loop ends at 0:12');
  await p.evaluate(() => { const c = document.querySelector('#lpLoopCountRow278 .chip[data-n="3"]'); if (c) c.click(); });
  await p.waitForTimeout(300);
  await p.evaluate(() => { const b = document.getElementById('lpRestartDrill7556'); if (b) b.click(); });
  await p.waitForFunction(() => !!(document.getElementById('lpVideo') || {}).paused, null, { timeout: 25000 })
    .catch(() => { throw new Error('the counted drill never stopped the file'); });
  const done = await now();
  assert.match(done.msg, /finished: 3 passes/, 'the drill says it is finished - ' + JSON.stringify(done.msg));
  assert.ok(Math.abs(done.t - 12) <= 0.05,
    'a counted drill comes to rest on B, not past it - got ' + done.t + ' s for a loop ending at 0:12');
  console.log('round16518: a loop that stops on its own stops on B');
});
