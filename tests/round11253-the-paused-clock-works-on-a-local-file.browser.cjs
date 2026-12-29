/* Round 11253 (w2): the paused clock works on a local file, not only on YouTube.

   The paused clock chip promises "A big glass clock appears when the video stays paused for a while." Measured with the
   chip on and the page's clock emulated from boot: a YouTube video paused for four minutes raises the veil, and a local
   file paused for four minutes does not - pclkPausedNow() asked for a curId before it ever looked at the local player, and
   a local file has no curId. The comment on the feature says it works on both.

   This guard installs the clock before the page boots (a clock installed after boot leaves the three-second interval on
   real time and measures nothing), plays a local file, pauses it, advances four minutes and asks whether the veil is up.
*/
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    pr.pauseClock = true;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
  });
  await p.clock.install();
  await boot();
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').pauseClock), true, 'the chip is on');

  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 30000 });
  // the harness's own fixture is about two seconds long, so the file is paused a fifth of a second in - near the end the
  // clock is right not to appear, and that is not what this guard is asking about
  await p.evaluate(async () => { const v = document.getElementById('lpVideo'); v.muted = true; v.currentTime = 0.2; await v.play().catch(() => {}); });
  await p.clock.fastForward(200);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = 0.2; v.pause(); });
  // four one-minute steps, not one four-minute jump: the app's three-second interval has to tick through the wait, and a
  // single jump fires it far fewer times than three real minutes would
  for (let i = 0; i < 4; i++) { await p.clock.fastForward(60000); await p.waitForTimeout(150); }
  await p.waitForTimeout(400);

  const st = await p.evaluate(() => {
    const el = document.getElementById('vpPauseClock');
    const v = document.getElementById('lpVideo');
    return { shown: !!(el && el.classList.contains('show')), paused: v.paused, ended: v.ended, duration: v.duration, currentTime: v.currentTime };
  });
  assert.equal(st.paused, true, 'the file is paused for the wait');
  assert.equal(st.shown, true, 'four paused minutes raise the clock on a local file too: ' + JSON.stringify(st));
  console.log('PASS a paused local file raises the clock after four minutes (duration ' + st.duration.toFixed(1) + 's, at ' + st.currentTime.toFixed(1) + 's)');
});
