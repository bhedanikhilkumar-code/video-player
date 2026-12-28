// Round 10714 (w12, timers lane): two timers can come due within seconds of each other, and what a person meets then is
// worth pinning because it is easy to get backwards. The up-next countdown promises to start the next queued video in three
// seconds; the sleep timer promises to stop everything when its time is up. Measured on the tip with the fake player, a
// two-video queue, the countdown at three seconds and the sleep timer nine seconds out: the countdown starts the second
// video first, and the sleep timer then pauses that video and says so. The order is what the settings asked for - the
// countdown was due first - and the sentence is true: the video it paused is the one playing.
// What this does not claim: that a person would want the queue to move on at all in the last seconds of a sleep timer. That
// is a product decision, not a behaviour this round found to be false.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round10714-the-countdown-and-the-sleep-timer-in-order.browser.cjs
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
        queue: [{ id: 'dQw4w9WgXcQ', title: 'One' }, { id: 'aqz-KE-bpKQ', title: 'Two' }],
        favs: [], hist: [], later: [],
      }));
      // Round 15507 (w12): nine seconds was written before the reload, so this guard raced its own setup - measured on the tip,
      // the reload, the fake player, the load and the wait for the first command take longer than that here, and the guard met a
      // timer that had already fired ("Sleep timer finished - paused.") before anything was playing. The window is wide enough for
      // the setup now, and the end is waited for rather than slept through; the countdown still comes due first, which is the order
      // this guard is about.
      localStorage.setItem('vp-sleep-end.v1', String(Date.now() + 60000));
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1200);
    await fake.install(p);
    await p.evaluate(() => {
      const i = document.querySelector('#url, #linkInput, input[type="url"]');
      i.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      i.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
    await p.waitForFunction(() => [...document.querySelectorAll('iframe')].some((f) => /youtube/.test(f.src)), null, { timeout: 30000 });
    assert.ok(await fake.waitForCommand(p, 'setVolume', 15000), 'the app is talking to the player');

    const state = () => p.evaluate(() => {
      const f = [...document.querySelectorAll('iframe')].map((x) => x.src).filter((s) => /youtube/.test(s)).pop() || '';
      const m = /embed\/([\w-]{11})/.exec(f);
      return { id: m ? m[1] : null, sleep: (document.getElementById('sleepLabel') || {}).textContent || '', bar: !!(document.getElementById('upnextBar') && !document.getElementById('upnextBar').hidden) };
    });

    const armed = await state();
    assert.match(armed.sleep, /Pauses in 0:[0-5]\d/, 'the sleep timer is counting before anything ends (' + JSON.stringify(armed) + ')');
    assert.equal(armed.id, 'dQw4w9WgXcQ', 'on the first video (' + JSON.stringify(armed) + ')');

    await fake.playerFrame(p).evaluate(() => {
      try { window.parent.postMessage(JSON.stringify({ event: 'onStateChange', info: 0 }), '*'); } catch (e) {}
    });
    await p.waitForTimeout(2500);
    const during = await state();
    assert.equal(during.bar, true, 'the countdown is up while the sleep timer still has time left (' + JSON.stringify(during) + ')');

    let after = await state();
    for (let i = 0; i < 80 && !/Sleep timer finished/.test(after.sleep); i++) {
      await p.waitForTimeout(1000);
      after = await state();
    }
    assert.equal(after.id, 'aqz-KE-bpKQ', 'the countdown starts the second video, because it was due first (' + JSON.stringify(after) + ')');
    assert.equal(after.sleep, 'Sleep timer finished - paused. Press Play to continue.', 'and the sleep timer then pauses that video and says so (' + after.sleep + ')');
    const paused = (await fake.commands(p)).map((c) => c.func).includes('pauseVideo');
    assert.equal(paused, true, 'the player was told to pause, so the sentence is true of what is playing');

    console.log('PASS the countdown plays the next video and the sleep timer then pauses it, in the order they were due');
  });
})();
