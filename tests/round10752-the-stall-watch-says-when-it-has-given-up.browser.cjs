// Round 10752 (w12): the stall watch says when it has given up.
//
// The watch's own hint promises two attempts: reload once, then drop the quality a step and try again. Both attempts can
// end in a silent return - the second is refused when Quality lock or Data saver is on, or when the drop has already been
// made - and nothing was said at the moment it stopped working on the video. A spinner the watch has abandoned looks
// exactly like one it is still working on, which is the one thing a watchdog must never do.
//
// The two twenty-second windows are not waited out: the page's own Date.now is shifted forward instead, and the watch's
// real five-second tick does the rest. The windows are still twenty seconds of buffering in what they assert - the watch
// reads Date.now, which is the only clock it has - and the run takes about twenty seconds instead of a minute, which is
// what lets it sit inside a landing call.
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  await harness(async ({ p }) => {
    await fake.install(p);
    await p.evaluate(() => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', qualityLock: true })));
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await p.evaluate(() => {
      const inp = document.querySelector('#url, #linkInput, input[type="url"]');
      if (!inp) throw new Error('no link input on the page');
      inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
    await p.waitForFunction(() => window.__vpIsPlaying && window.__vpIsPlaying(), null, { timeout: 20000 });

    // the page's clock, shiftable; every other timer in the app keeps running on real time
    await p.evaluate(() => { const real = Date.now.bind(Date); window.__shift10752 = 0; Date.now = function () { return real() + window.__shift10752; }; });
    const shift = (ms) => p.evaluate((m) => { window.__shift10752 += m; }, ms);

    // first stall: twenty seconds of buffering, then the reload the watch promises
    await fake.buffering(p, true);
    await sleep(900);           // the state has to arrive before the clock moves past it
    await shift(21000);
    let first = null;
    for (let i = 0; i < 24 && !first; i++) {
      await sleep(500);
      const s = await p.evaluate(() => window.__vpStall295());
      if (s.didFor && s.didFor === s.curId) first = s;
    }
    assert.ok(first, 'the first stall is still answered with the reload the watch promises');

    // second stall: the drop is refused by Quality lock, and the watch stops working on this video
    await fake.buffering(p, true);
    await sleep(900);
    await shift(21000);
    let said = '';
    for (let i = 0; i < 24; i++) {
      await sleep(500);
      said = await p.evaluate(() => ((document.querySelector('#vpToast') || {}).textContent || '').trim());
      if (/stall watch/i.test(said)) break;
    }
    assert.match(said, /stall watch has done all it can/,
      'a watch that has stopped working on a video says so, instead of leaving a spinner that looks like it is still working: ' + JSON.stringify(said));

    console.log('PASS: the stall watch says when it has done all it can for a video.');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; });
