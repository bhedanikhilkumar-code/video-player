// Round 13217 (w12, timers lane): the sleep timer's sentence says whether the pause it just made stopped something that
// was playing, and `playing` is written only by the player's own state message. When the up-next countdown starts the next
// video and the timer fires before that message arrives, the app used to read "nothing was playing" and put "Sleep timer
// finished." on the line over a video it had just paused.
// This guard holds that message back on purpose, so the red is about the sentence every time rather than about a race. With
// the "I am playing" message withheld, the only honest way to know the player was playing is to ask it - and the pause the
// timer sends anyway is the question: the player answers state 2 only if it was playing.
// What this does not claim: that the state message is ever late in the wild at any particular interval. The hold is a
// deliberate copy of the lag, not a measurement of it.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round13217-the-sleep-sentence-waits-for-the-player.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p }) => {
    // Every listener the app registers for a player message goes through this wrapper, so a state 1 message can be held
    // back the way a slow box holds it back - not by breaking the player, which still answers the pause normally.
    await p.addInitScript(() => {
      const orig = window.addEventListener;
      window.__hold13217 = false;
      window.addEventListener = function (type, fn, opts) {
        if (type !== 'message' || typeof fn !== 'function') return orig.call(window, type, fn, opts);
        const wrapped = function (e) {
          if (window.__hold13217) {
            let d = null;
            try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (x) { d = null; }
            if (d && d.event === 'onStateChange' && d.info === 1) return;
          }
          return fn.call(this, e);
        };
        return orig.call(window, type, wrapped, opts);
      };
    });
    await p.evaluate(() => {
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.upnextSecs = 3; pr.autoCont = true;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
      localStorage.setItem('vp-library.v1', JSON.stringify({
        queue: [{ id: 'dQw4w9WgXcQ', title: 'One' }, { id: 'aqz-KE-bpKQ', title: 'Two' }],
        favs: [], hist: [], later: [],
      }));
      localStorage.setItem('vp-sleep-end.v1', String(Date.now() + 9000));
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
      return { id: m ? m[1] : null, sleep: (document.getElementById('sleepLabel') || {}).textContent || '' };
    });

    const armed = await state();
    assert.match(armed.sleep, /Pauses in 0:0\d/, 'the sleep timer is counting before anything ends (' + JSON.stringify(armed) + ')');
    assert.equal(armed.id, 'dQw4w9WgXcQ', 'on the first video (' + JSON.stringify(armed) + ')');

    // From here the player's "I am playing" message never reaches the app, so `playing` is stale at the moment the timer
    // fires - the same fact a slow box gives it.
    await p.evaluate(() => { window.__hold13217 = true; });
    await fake.playerFrame(p).evaluate(() => {
      try { window.parent.postMessage(JSON.stringify({ event: 'onStateChange', info: 0 }), '*'); } catch (e) {}
    });
    await p.waitForTimeout(10500);

    const after = await state();
    assert.equal(after.id, 'aqz-KE-bpKQ', 'the countdown starts the second video (' + JSON.stringify(after) + ')');
    const paused = (await fake.commands(p)).map((c) => c.func).includes('pauseVideo');
    assert.equal(paused, true, 'the player was told to pause, so there was something playing to stop');
    assert.equal(after.sleep, 'Sleep timer finished - paused. Press Play to continue.',
      'and the sentence says so, though the player never told the app it was playing (' + after.sleep + ')');

    console.log('PASS the sleep sentence names the pause the player confirmed, with the state message held back');
  });
})();
