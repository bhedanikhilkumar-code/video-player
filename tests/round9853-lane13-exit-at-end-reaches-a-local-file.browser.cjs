// Run with: node tests/round9853-lane13-exit-at-end-reaches-a-local-file.browser.cjs
//
// Round 9853 (lane 13): "Exit at end" reaches a local file, not only a link.
//
// The chip says "Exit at end: on", its toast says "full screen closes by itself when the video finishes", and the
// feature finder calls it "Leave full screen when the video ends". Measured before this round: that rule lived only in
// the link player's own state handler, so a file opened here played to its end in full screen and the screen stayed
// exactly where it was. The promise is about the video, and the app plays two kinds of video.
//
// The second case is the rule's other half: with the chip off, the screen stays. Without it a fix that always left
// full screen when a file ended would pass the first case.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const setChip = async (on) => {
    await p.evaluate((v) => {
      const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      prefs.fsExitEnd = v;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
    }, on);
    await boot();
  };
  const fullscreen = () => p.evaluate(() => document.fullscreenElement ? (document.fullscreenElement.id || document.fullscreenElement.tagName) : null);

  // A file in full screen, played to its end.
  const playToEnd = async () => {
    await p.locator('#lpFile').setInputFiles(require('./round548-video-fixture.cjs')());
    await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
    await p.evaluate(() => lpVideo.play().catch(() => {}));
    await p.waitForTimeout(1200);
    await p.locator('#lpFullBtn').click({ timeout: 8000 });
    await p.waitForTimeout(800);
    assert.equal(await fullscreen(), 'lpFullWrap', 'the file is in full screen before it ends');
    const dur = await p.evaluate(() => lpVideo.duration);
    await p.evaluate((d) => { lpVideo.currentTime = Math.max(0, d - 0.6); }, dur);
    await p.waitForFunction(() => lpVideo.ended, null, { timeout: 30000 });
    await p.waitForTimeout(1200);
    return fullscreen();
  };

  // on: the end leaves full screen
  await setChip(true);
  assert.equal(await playToEnd(), null, 'with Exit at end on, a local file that finishes leaves full screen');

  // off: the end leaves full screen alone
  await setChip(false);
  assert.equal(await playToEnd(), 'lpFullWrap', 'with Exit at end off, the screen stays where it was');

  assert.deepEqual(errors, []);
  console.log('PASS Exit at end reaches a local file: with the chip on, a file that finishes leaves full screen; with it ' +
    'off, the screen stays.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
