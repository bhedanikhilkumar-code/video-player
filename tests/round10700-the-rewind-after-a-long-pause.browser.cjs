
// Round 10700 (w12, timers lane): the app promises "Went back {n} seconds after the break." - a rule over time, because
// it only holds after a pause long enough to count as a break (30 seconds in the code) and only when the video is far
// enough in to rewind.
//
// Measured on the tip with the fake player, the rewind setting at 5 seconds and the page clock driven instead of waited:
// pausing at 100.75 and resuming 31 seconds later sends seekTo(95.75, true), exactly five seconds back from the second it
// paused at, and a five second pause sends nothing.
//
// Round 17214 re-formed it. The guard drove the pause with p.clock.runFor(31000), which replays every timer the page sets
// tick by tick - the app's own intervals, the fake player's two beat loops and the delivery timer - and that took over
// seventy seconds of wall time for thirty-one seconds of clock, so the guard never finished inside a lane. It now jumps the
// clock (p.clock.fastForward) and pins the second it paused at with the fixture's own hold, which keeps reporting the same
// currentTime until the test lets go; before that, the app's clock drifted between deliveries and the seek carried the
// drift (measured: 98 where the promise says 95.75). The pause length itself is still the app's own Date.now() reading, so
// the 30 second rule is measured, not simulated away.
//
// What this cannot measure here: the sentence itself in the toast, because another toast can replace it in the same
// moment; the guard pins the seek, which is what the sentence is about.
// Run: NODE_PATH=<node_modules> node tests/round10700-the-rewind-after-a-long-pause.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p }) => {
    await p.evaluate(() => {
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.rwPause = 5;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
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

    // the page's own clock drives the pause length, so a 31 second break costs no real time
    await p.clock.install();
    const frame = () => fake.playerFrame(p);
    const state = (info) => frame().evaluate((n) => {
      try { window.parent.postMessage(JSON.stringify({ event: 'onStateChange', info: n }), '*'); } catch (e) {}
    }, info);
    const hold = (t) => frame().evaluate((t) => { window.__fakeHold(t); }, t);
    const release = () => frame().evaluate(() => { window.__fakeRelease(); });
    const seeks = async () => (await fake.commands(p)).filter((c) => c.func === 'seekTo').map((c) => c.args[0]);

    // a long pause: 31 seconds, from a second far enough in to rewind
    await hold(100.75);
    const before = await seeks();
    await state(2);
    await p.waitForTimeout(200);
    await p.clock.fastForward(31000);
    await state(1);
    await p.waitForTimeout(800);
    const afterLong = await seeks();
    const rewound = afterLong.filter((t) => !before.includes(t));
    assert.equal(rewound.length, 1, 'resuming after a 31 second pause seeks once (' + JSON.stringify(afterLong.slice(-3)) + ')');
    assert.ok(Math.abs(rewound[0] - 95.75) < 0.6,
      'and it goes back the five seconds the setting names, from the second it paused at (' + rewound[0] + ')');

    // a short pause is not a break, and nothing is rewound for it
    await hold(40);
    const beforeShort = await seeks();
    await state(2);
    await p.waitForTimeout(200);
    await p.clock.fastForward(5000);
    await state(1);
    await p.waitForTimeout(800);
    const afterShort = await seeks();
    assert.equal(afterShort.length, beforeShort.length, 'a five second pause rewinds nothing (' + JSON.stringify(afterShort.slice(-2)) + ')');
    await release();

    console.log('PASS a long pause rewinds the number of seconds the setting names, and a short one rewinds nothing');
  });
})();
