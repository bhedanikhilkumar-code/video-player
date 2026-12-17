// Round 10130 (w12, timers lane): the up-next countdown is a timer that promises to play the next video when it reaches
// zero. Round 9868 measured that promise at 3, 5 and 10 seconds and Off. What it did not check is what happens when the
// person does not wait for it: tapping Next while the bar is counting must play the next video once and cancel the timer,
// because a timer that still fires after a manual skip would jump over a video the person never saw.
// Measured on the tip with the fake player and the countdown set to 3s: the bar appears when the video ends, tapping
// Next loads the second video and the bar goes, and four and a half seconds later - past the moment the countdown would
// have fired - the player is still on the second video. Nothing was false; this is the guard.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round10130-manual-next-cancels-the-countdown.browser.cjs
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
        queue: [{ id: 'dQw4w9WgXcQ', title: 'One' }, { id: 'aqz-KE-bpKQ', title: 'Two' }, { id: 'jNQXAC9IVRw', title: 'Three' }],
        favs: [], hist: [], later: [],
      }));
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1400);
    await fake.install(p);
    await p.evaluate(() => {
      const inp = document.querySelector('#url, #linkInput, input[type="url"]');
      inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
    await p.waitForFunction(() => [...document.querySelectorAll('iframe')].some((f) => /youtube/.test(f.src)), null, { timeout: 30000 });
    assert.ok(await fake.waitForCommand(p, 'setVolume', 15000), 'the app is talking to the player');

    const state = () => p.evaluate(() => {
      const f = [...document.querySelectorAll('iframe')].map((x) => x.src).filter((s) => /youtube/.test(s)).pop() || '';
      const m = /embed\/([\w-]{11})/.exec(f);
      return {
        link: m ? m[1] : '',
        bar: !!(document.getElementById('upnextBar') && !document.getElementById('upnextBar').hidden),
      };
    });

    const f = fake.playerFrame(p);
    await f.evaluate(() => { try { window.parent.postMessage(JSON.stringify({ event: 'onStateChange', info: 0 }), '*'); } catch (e) {} });
    await p.waitForFunction(() => { const b = document.getElementById('upnextBar'); return !!(b && !b.hidden); }, null, { timeout: 15000 });
    assert.match((await state()).link, /dQw4w9WgXcQ/, 'the countdown starts on the video that ended (' + JSON.stringify(await state()) + ')');

    await p.locator('#nextBtn').first().click();
    await p.waitForTimeout(1200);
    const skipped = await state();
    assert.match(skipped.link, /aqz-KE/, 'tapping Next plays the next video at once (' + JSON.stringify(skipped) + ')');
    assert.equal(skipped.bar, false, 'and the countdown bar goes with it (' + JSON.stringify(skipped) + ')');

    await p.waitForTimeout(4500);
    const later = await state();
    assert.match(later.link, /aqz-KE/, 'and the cancelled countdown never fires late, so it does not jump over a video (' + JSON.stringify(later) + ')');

    console.log('PASS a manual Next cancels the up-next countdown, and it never fires late');
  });
})();
