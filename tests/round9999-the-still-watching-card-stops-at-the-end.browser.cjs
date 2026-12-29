// Round 9999 (timers lane): the "Still watching?" card is the one timer card nobody has driven. Its promise is a stop:
// after the number of auto-played videos the person chose, it stops autoplay, asks, and counts 30 seconds down; if nobody
// answers, the page says "Paused here. Tap a video when you're back." The claim to check is that the sentence is true -
// that nothing plays after it, and that "Pause here" stops the queue rather than only saying so.
// Measured on the tip with the fake player: with the check set to 2 and autoplay on, the first end plays the next video,
// the second end shows the card instead and nothing starts, the card's own line counts down from 30, and "Pause here"
// hides the card, writes "Paused here. Tap a video when you're back." and starts nothing.
// What this cannot measure: the 30 second timeout running to zero (the guard reads the countdown's first ticks and takes
// the button, so it stays inside the landing call).
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round9999-the-still-watching-card-stops-at-the-end.browser.cjs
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
        queue: [{ id: 'dQw4w9WgXcQ', title: 'First one' }, { id: 'aqz-KE-bpKQ', title: 'Second one' }],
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

    const card = () => p.evaluate(() => {
      const c = document.getElementById('vpStillCard');
      return {
        shown: !!(c && !c.hidden),
        title: c ? (c.querySelector('.sw-t') || {}).textContent : null,
        line: c ? (c.querySelector('.sw-s') || {}).textContent : null,
        link: (document.querySelector('#url, #linkInput, input[type="url"]') || {}).value || '',
        msg: (document.getElementById('queueModeMsg') || {}).textContent || '',
      };
    });
    const end = async () => {
      const f = fake.playerFrame(p);
      await f.evaluate(() => { try { window.parent.postMessage(JSON.stringify({ event: 'onStateChange', info: 0 }), '*'); } catch (e) {} });
    };

    assert.equal((await card()).shown, false, 'the card is not there while the first video plays');

    await end();
    await p.waitForFunction(() => /aqz-KE/.test((document.querySelector('#url, #linkInput, input[type="url"]') || {}).value || ''), null, { timeout: 15000 });
    const afterFirst = await card();
    assert.equal(afterFirst.shown, false, 'the first end plays the next video instead of asking, because the check is set to 2 (' + JSON.stringify(afterFirst) + ')');

    await end();
    await p.waitForFunction(() => { const c = document.getElementById('vpStillCard'); return !!(c && !c.hidden); }, null, { timeout: 15000 });
    const asked = await card();
    assert.equal(asked.title, 'Still watching?', 'the second end asks the question instead of playing the third (' + JSON.stringify(asked) + ')');
    assert.match(String(asked.line), /^No taps for a while - pausing in 30s$/, 'and its line says how long is left (' + asked.line + ')');
    assert.match(asked.link, /aqz-KE/, 'and nothing has started meanwhile (' + asked.link + ')');

    await p.waitForTimeout(1300);
    const ticked = await card();
    assert.match(String(ticked.line), /^No taps for a while - pausing in (28|29)s$/, 'and the line counts down by the second (' + ticked.line + ')');

    await p.locator('#vpStillCard .sw-no').click();
    await p.waitForTimeout(900);
    const after = await card();
    assert.equal(after.shown, false, 'Pause here takes the card away (' + JSON.stringify(after) + ')');
    assert.equal(after.msg.trim(), "Paused here. Tap a video when you're back.", 'and the page says where it stopped (' + after.msg + ')');
    assert.match(after.link, /aqz-KE/, 'and nothing plays after it, so the sentence is true (' + after.link + ')');

    console.log('PASS the still-watching card stops the queue where it says it did, and its countdown runs');
  });
})();
