/* Round 14148 (w12): a held sleep timer says it is held.
 *
 * "Count down only while playing" is the switch a person turns on so a phone call does not eat their timer. With it on and
 * nothing playing, the countdown holds - and until this round the line kept saying "Pauses in 4:58" over a number that was
 * not moving. Measured on the base with a video actually playing: armed at 4:59, paused, and eleven seconds later it still
 * read "Pauses in 4:58" with the stored end pushed forward on every tick. The screen promised a pause the timer was not
 * counting toward, and a glance could not tell "waiting for playback" from "stuck".
 *
 * A held timer now reads "Held at 4:58" - the same number, the same spans, the same width as the running line, so the pill
 * keeps the one run it has to fit (round 3380). The running line keeps its own words, and so does the default timer, which
 * counts down through a pause by design. */
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  await harness(async ({ p }) => {
    await fake.install(p);
    await p.evaluate(() => {
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-sleep-playonly.v1', '1');
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(400);

    const play = async () => {
      await p.evaluate(() => {
        const inp = document.querySelector('#url, #linkInput, input[type="url"]');
        inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
        inp.dispatchEvent(new Event('input', { bubbles: true }));
      });
      await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
      await p.waitForFunction(() => window.__vpIsPlaying && window.__vpIsPlaying(), null, { timeout: 20000 });
    };
    const arm = async (mins) => {
      await p.locator('#ctl-sleep').evaluate((e) => { e.open = true; });
      await p.locator('#sleepMinutes').fill(String(mins));
      await p.locator('#sleepStart').click();
      await p.waitForTimeout(700);
    };
    const line = () => p.evaluate(() => {
      const lab = document.getElementById('sleepLabel'), pill = document.getElementById('sleepPill');
      return {
        label: (lab.textContent || '').trim(),
        pill: (pill.textContent || '').trim(),
        shown: pill.classList.contains('show'),
        playing: !!(window.__vpIsPlaying && window.__vpIsPlaying())
      };
    });

    await play();
    await arm(5);
    const running = await line();
    assert.match(running.label, /^Pauses in /, 'a running timer still says what it is counting toward: ' + JSON.stringify(running));
    assert.equal(running.shown, true, 'and the pill is up');

    await p.locator('#playBtn').click();
    await p.waitForTimeout(1200);
    const held = await line();
    assert.equal(held.playing, false, 'the video is paused, so a play-only timer is held');
    assert.match(held.label, /^Held at \d+:\d\d$/, 'a held timer says it is held, and gives the number it is holding: ' + JSON.stringify(held));
    assert.equal(held.label.indexOf('('), -1, 'and no clock time, because the end moves when playback resumes: ' + JSON.stringify(held));
    assert.match(held.pill, /^Held at \d+:\d\d/, 'the pill, which mirrors the card, says the same: ' + JSON.stringify(held));

    await sleep(4000);
    const stillHeld = await line();
    assert.equal(stillHeld.label, held.label, 'the number does not move while the timer is held: ' + JSON.stringify(stillHeld) + ' was ' + JSON.stringify(held));

    await p.locator('#playBtn').click();
    await p.waitForFunction(() => window.__vpIsPlaying && window.__vpIsPlaying(), null, { timeout: 20000 });
    await p.waitForTimeout(1500);
    const resumed = await line();
    assert.match(resumed.label, /^Pauses in /, 'playback resumes and the line counts down again: ' + JSON.stringify(resumed));
    assert.notEqual(resumed.label, running.label, 'and the countdown moved on from where it was armed');

    // the default timer, which counts down through a pause on purpose, keeps its own words
    await p.evaluate(() => localStorage.setItem('vp-sleep-playonly.v1', '0'));
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(400);
    await play();
    await arm(5);
    await p.locator('#playBtn').click();
    await p.waitForTimeout(1200);
    const offHeld = await line();
    assert.match(offHeld.label, /^Pauses in /, 'a default timer counts down through a pause and still says so: ' + JSON.stringify(offHeld));
    await sleep(3500);
    const offLater = await line();
    assert.notEqual(offLater.label, offHeld.label, 'and it is counting, so its number moves: ' + JSON.stringify(offLater) + ' was ' + JSON.stringify(offHeld));

    console.log('PASS a held sleep timer says "Held at <time>" and does not move, a running one says "Pauses in" and counts, and the default timer still counts through a pause');
  });
})();
