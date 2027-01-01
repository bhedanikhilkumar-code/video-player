// Round 13093 (w12, timers lane): 10714's guard decided the sleep timer's sentence with a fixed 8 s wait against a 9 s timer,
// so its verdict depended on which side of the gap between two videos the fire landed on - and on how loaded the box was.
// Measured at 4 runnable on this 1-CPU box, the same guard goes red; unloaded it passes twice in a row.
//
// This is the same guard with the clock taken out of the verdict: it waits for the second video to actually be playing, then
// makes the timer due, then asserts the sentence against what the app was playing at that moment. It keeps 10714's order
// claim - the countdown was due first, and the sleep timer stops the video the countdown started.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round13093-the-sleep-sentence-follows-what-is-playing.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

const PAUSED = 'Sleep timer finished - paused. Press Play to continue.';
const PLAIN = 'Sleep timer finished.';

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
      localStorage.removeItem('vp-sleep-end.v1');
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
    assert.ok(await fake.waitForCommand(p, 'setVolume', 30000), 'the app is talking to the player');

    // the timer is armed here, with the whole run in front of it, so nothing about the verdict depends on how long the
    // page took to load: ten minutes is the shortest chip the app offers
    await p.evaluate(() => { document.querySelector('#sleepChips .chip[data-value="10"]').click(); });
    const armed = await p.evaluate(() => (document.getElementById('sleepLabel') || {}).textContent || '');
    assert.match(armed, /Pauses in /, 'the sleep timer is counting before anything ends (' + JSON.stringify(armed) + ')');

    // video one ends; the countdown was due first, so it starts video two
    await fake.playerFrame(p).evaluate(() => {
      try { window.parent.postMessage(JSON.stringify({ event: 'onStateChange', info: 0 }), '*'); } catch (e) {}
    });
    // wait for the state, not for a clock: video two is the one in the frame and the app says it is playing
    await p.waitForFunction(() => {
      const f = [...document.querySelectorAll('iframe')].map((x) => x.src).filter((s) => /youtube/.test(s)).pop() || '';
      return /aqz-KE-bpKQ/.test(f) && !!(window.__vpIsPlaying && window.__vpIsPlaying());
    }, null, { timeout: 60000 });
    const before = await p.evaluate(() => {
      const f = [...document.querySelectorAll('iframe')].map((x) => x.src).filter((s) => /youtube/.test(s)).pop() || '';
      return { playing: !!(window.__vpIsPlaying && window.__vpIsPlaying()), id: (/embed\/([\w-]{11})/.exec(f) || [])[1] || null };
    });
    assert.equal(before.playing, true, 'the second video is playing before the timer is due (' + JSON.stringify(before) + ')');
    assert.equal(before.id, 'aqz-KE-bpKQ', 'and it is the one the countdown started (' + JSON.stringify(before) + ')');

    // now the timer is due. The shift only moves the timer's own arithmetic: the countdown's delay is a real timer.
    await p.evaluate(() => { const real = Date.now.bind(Date); Date.now = () => real() + 11 * 60000; });
    await p.waitForFunction(() => /Sleep timer finished/.test((document.getElementById('sleepLabel') || {}).textContent || ''), null, { timeout: 30000 });
    const after = await p.evaluate(() => {
      const f = [...document.querySelectorAll('iframe')].map((x) => x.src).filter((s) => /youtube/.test(s)).pop() || '';
      return { label: (document.getElementById('sleepLabel') || {}).textContent || '', id: (/embed\/([\w-]{11})/.exec(f) || [])[1] || null };
    });
    assert.equal(after.id, 'aqz-KE-bpKQ', 'the video the timer stopped is the one the countdown started (' + JSON.stringify(after) + ')');
    // the verdict is the sentence against what was playing at the fire, which the guard measured itself
    const want = before.playing ? PAUSED : PLAIN;
    const other = before.playing ? PLAIN : PAUSED;
    assert.ok(after.label.indexOf(want) === 0, 'the sentence matches what was playing at the fire (' + JSON.stringify({ before: before, after: after.label }) + ')');
    assert.ok(after.label.indexOf(other) !== 0, 'and it is not the other sentence (' + JSON.stringify(after.label) + ')');
    const paused = (await fake.commands(p)).map((c) => c.func).includes('pauseVideo');
    assert.equal(paused, true, 'the player was told to pause, so the sentence is true of what is playing');

    console.log('PASS the sleep sentence follows what was playing at the fire, and the countdown still goes first');
  });
})().catch((e) => { console.error('FAIL ' + (e && e.message || e)); process.exit(1); });
