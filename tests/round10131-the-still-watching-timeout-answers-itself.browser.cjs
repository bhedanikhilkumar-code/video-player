// Round 10131 (w12, timers lane): round 10131 finishes the "Still watching?" card: the earlier guard pinned it's sentence for the button, and left its
// own 30 second timeout unmeasured because waiting it out made the guard slower than the landing call that has to run it.
// The timeout is the half nobody answers: if the person walks away, the card has to answer itself, take itself away and
// say where the queue stopped, with nothing playing. This guard drives that clock instead of waiting for it.
// Measured on the tip with the fake player and the check set to 2: the card shows after the second video ends, and 31
// seconds later the card is gone, the page reads "Paused here. Tap a video when you're back." and the player is still on
// the video that ended.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round10131-the-still-watching-timeout-answers-itself.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p }) => {
    await p.evaluate(() => {
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.upnextSecs = 0; pr.autoCont = true;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
      localStorage.setItem('vp-stillwatch.v1', '2');
      localStorage.setItem('vp-library.v1', JSON.stringify({
        queue: [{ id: 'dQw4w9WgXcQ', title: 'One' }, { id: 'aqz-KE-bpKQ', title: 'Two' }],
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

    const end = async () => fake.playerFrame(p).evaluate(() => {
      try { window.parent.postMessage(JSON.stringify({ event: 'onStateChange', info: 0 }), '*'); } catch (e) {}
    });
    const card = () => p.evaluate(() => {
      const c = document.getElementById('vpStillCard');
      return {
        shown: !!(c && !c.hidden),
        line: c ? (c.querySelector('.sw-s') || {}).textContent : null,
        msg: (document.getElementById('queueModeMsg') || {}).textContent || '',
        link: (document.querySelector('#url, #linkInput, input[type="url"]') || {}).value || '',
      };
    });

    // the clock the card counts on has to be this page's own before the card makes its interval, so the guard drives it
    // rather than sitting through 30 real seconds
    await p.clock.install();
    await end();
    await p.waitForTimeout(2200);
    await end();
    await p.waitForFunction(() => { const c = document.getElementById('vpStillCard'); return !!(c && !c.hidden); }, null, { timeout: 15000 });
    const asked = await card();
    assert.match(String(asked.line), /^No taps for a while - pausing in 30s$/, 'the card starts its 30 seconds (' + asked.line + ')');

    await p.clock.runFor(31000);
    await p.waitForTimeout(400);
    const after = await card();
    assert.equal(after.shown, false, 'after the 30 seconds the card answers itself and goes (' + JSON.stringify(after) + ')');
    assert.equal(after.msg.trim(), "Paused here. Tap a video when you're back.", 'and the page says where the queue stopped (' + after.msg + ')');
    assert.match(after.link, /aqz-KE/, 'and nothing plays after it (' + after.link + ')');

    console.log('PASS the still-watching card answers its own timeout, takes itself away, and says where the queue stopped');
  });
})();
