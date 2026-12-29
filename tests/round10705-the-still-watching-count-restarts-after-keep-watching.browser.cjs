// Round 10705 (w12, timers lane): the still-watching check is a count with a promise - "Still watching? after: 2" means
// the card appears every two auto-played videos, not once and never again. Round 9999 pinned what the card says and round
// 10131 pinned its timeout; neither measured the counter after the person answers "Keep watching".
// Measured on the tip with the fake player and a four-video queue, the check set to 2 and autoplay on: the first end
// plays video two, the second end asks, "Keep watching" plays video three, the third end plays video four without asking,
// and the fourth end asks again - so the count restarted at the answer, which is what "every two" means.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round10705-the-still-watching-count-restarts-after-keep-watching.browser.cjs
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
        queue: [
          { id: 'dQw4w9WgXcQ', title: 'One' }, { id: 'aqz-KE-bpKQ', title: 'Two' },
          { id: 'jNQXAC9IVRw', title: 'Three' }, { id: '9bZkp7q19f0', title: 'Four' },
        ],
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

    const card = () => p.evaluate(() => {
      const c = document.getElementById('vpStillCard');
      return { shown: !!(c && !c.hidden), link: (document.querySelector('#url, #linkInput, input[type="url"]') || {}).value || '' };
    });
    const end = async () => fake.playerFrame(p).evaluate(() => {
      try { window.parent.postMessage(JSON.stringify({ event: 'onStateChange', info: 0 }), '*'); } catch (e) {}
    });

    await end();
    await p.waitForFunction(() => /aqz-KE/.test((document.querySelector('#url, #linkInput, input[type="url"]') || {}).value || ''), null, { timeout: 15000 });
    assert.equal((await card()).shown, false, 'the first end plays the next video, because the check is set to 2');

    await end();
    await p.waitForFunction(() => { const c = document.getElementById('vpStillCard'); return !!(c && !c.hidden); }, null, { timeout: 15000 });
    assert.match((await card()).link, /aqz-KE/, 'the second end asks instead of playing the third');

    await p.locator('#vpStillCard .sw-yes').click();
    await p.waitForFunction(() => /jNQXAC9/.test((document.querySelector('#url, #linkInput, input[type="url"]') || {}).value || ''), null, { timeout: 15000 });
    assert.equal((await card()).shown, false, 'Keep watching plays the third video');

    await end();
    await p.waitForFunction(() => /9bZkp7/.test((document.querySelector('#url, #linkInput, input[type="url"]') || {}).value || ''), null, { timeout: 15000 });
    assert.equal((await card()).shown, false, 'and the third end plays the fourth without asking, so the count restarted at the answer');

    await end();
    await p.waitForFunction(() => { const c = document.getElementById('vpStillCard'); return !!(c && !c.hidden); }, null, { timeout: 15000 });
    assert.match((await card()).link, /9bZkp7/, 'and the fourth end asks again, which is what every two means');

    console.log('PASS the still-watching count restarts after Keep watching, so the card comes back every two videos');
  });
})();
