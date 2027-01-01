// Round 10706 (w12, timers lane): the up-next countdown says "Next in 3s: <title>" and plays that video when it reaches
// zero. Round 9868 measured the numbers it counts at, and round 10130 measured that a manual Next cancels it. Neither asked
// the other end: what the countdown does when the queue has no next video at all - it must not promise a title that is not
// there, and it must not sit counting toward a video that cannot play.
// Measured on the tip with the fake player, a one-video queue, autoplay on and the countdown set to 3s: ending the video
// shows no bar at all, and four seconds later nothing has started.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round10706-the-up-next-countdown-promises-only-a-video-that-is-there.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p }) => {
    await p.evaluate(() => {
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.upnextSecs = 3; pr.autoCont = true;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
      localStorage.setItem('vp-library.v1', JSON.stringify({
        queue: [{ id: 'dQw4w9WgXcQ', title: 'Only one' }],
        favs: [], hist: [], later: [],
      }));
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1200);
    await fake.install(p);
    await p.evaluate(() => {
      const inp = document.querySelector('#url, #linkInput, input[type="url"]');
      inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
    await p.waitForFunction(() => [...document.querySelectorAll('iframe')].some((f) => /youtube/.test(f.src)), null, { timeout: 30000 });
    assert.ok(await fake.waitForCommand(p, 'setVolume', 15000), 'the app is talking to the player');

    const bar = () => p.evaluate(() => {
      const b = document.getElementById('upnextBar');
      const t = document.getElementById('upnextT');
      return { shown: !!(b && !b.hidden), label: t ? t.textContent : null, link: (document.querySelector('#url, #linkInput, input[type="url"]') || {}).value || '' };
    });

    await fake.playerFrame(p).evaluate(() => {
      try { window.parent.postMessage(JSON.stringify({ event: 'onStateChange', info: 0 }), '*'); } catch (e) {}
    });
    await p.waitForTimeout(1200);
    const justEnded = await bar();
    assert.equal(justEnded.shown, false, 'the countdown never appears when there is no next video to name (' + JSON.stringify(justEnded) + ')');

    await p.waitForTimeout(3500);
    const later = await bar();
    assert.equal(later.shown, false, 'and it has not appeared late either (' + JSON.stringify(later) + ')');
    assert.match(later.link, /dQw4w9WgXcQ/, 'and nothing started, because there was nothing to start (' + later.link + ')');

    console.log('PASS the up-next countdown does not promise a video that is not in the queue');
  });
})();
