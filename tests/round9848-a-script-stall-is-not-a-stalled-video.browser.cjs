// Round 9848 (timers lane): the stall watch promises to reload a video that has stalled for 24 s. A tab whose script
// stops is not a stalled video - the file keeps playing, and the page simply could not run. Measured on the tip: with
// the page's script paused for 26 s, the same blob source came back, still playing, and the position had moved on, so
// the watch did not fire. That is the shape worth pinning: the watch reads the video, not the clock.
// The stall is the debugger paused, the same mechanism round 9846 uses; Page.setWebLifecycleState frozen is a no-op
// here (a 100 ms meter counts straight through it), so it would prove nothing.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round9848-a-script-stall-is-not-a-stalled-video.browser.cjs
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

run(async ({ p, boot, c, pick, files }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const cdp = await c.newCDPSession(p);

  await boot();
  await pick([files[0]]);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 5; v.play(); });
  await p.waitForTimeout(1500);
  const read = () => p.evaluate(() => {
    const v = document.querySelector('#lpVideo');
    return { t: Math.round(v.currentTime), src: v.currentSrc || v.src, ready: v.readyState, paused: v.paused };
  });
  const before = await read();
  assert.equal(before.paused, false, 'the file is playing before the stall (' + JSON.stringify(before) + ')');
  assert.ok(before.ready >= 3, 'and it has data (' + JSON.stringify(before) + ')');

  await cdp.send('Debugger.enable');
  await cdp.send('Debugger.pause');
  await new Promise((r) => setTimeout(r, 26000));
  await cdp.send('Debugger.resume');
  await p.waitForTimeout(2000);
  const after = await read();

  assert.equal(after.src, before.src, 'the watch did not reload the file (' + JSON.stringify({ before, after }) + ')');
  assert.equal(after.paused, false, 'and it is still playing');
  assert.ok(after.t > before.t + 5, 'and it played on through the stall instead of restarting (' + JSON.stringify({ before, after }) + ')');

  console.log('PASS a script stall is not a stalled video: the watch leaves the file alone and it plays on');
});
