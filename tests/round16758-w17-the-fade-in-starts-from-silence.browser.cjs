// Round 16758 (lane w17): this is the repaired round10704 - the fade in starts from silence and lasts the seconds it names.
// Round 10704 (w12, timers lane): the fade in setting promises a length - "Fade in set to {n} seconds", and its own help
// text says the sound "rises slowly from silence to the chosen volume over 2, 4 or 8 seconds". The code walks a 200 ms
// interval, so the promise is a timer, and nothing measured whether the walk lasts the seconds it names.
// Measured on the tip with the fake player and the page clock, fade set to 4 seconds over a volume of 100: the first
// command after play is setVolume(0), a quarter of the way through the sound is at 25, half way at 50, and at four
// seconds it is back to 100 with the fade over. Nothing was false; this is the guard.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round10704-the-fade-in-takes-the-seconds-it-names.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p }) => {
    await p.evaluate(() => {
      localStorage.setItem('vp-fadein.v1', '4');
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.volume = 100;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1200);
    await fake.install(p);
    await p.waitForTimeout(600);
    /* Round 16758 (lane w17): the fake clock used to be installed AFTER the link was loaded, so the fade that the fake's own
       "playing" event starts ran on the real clock and the faked clearInterval could not stop it - the first rise kept ticking
       under the second one and the level a second in was 100. The clock goes in before the load, so every interval the app
       creates is one this test can clear, and the fake's own ready events have already fired. */
    await p.clock.install();
    await p.evaluate(() => {
      const inp = document.querySelector('#url, #linkInput, input[type="url"]');
      inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
    await p.waitForFunction(() => [...document.querySelectorAll('iframe')].some((f) => /youtube/.test(f.src)), null, { timeout: 30000 });
    await p.waitForTimeout(800);
    assert.ok(await fake.waitForCommand(p, 'setVolume', 15000), 'the app is talking to the player');
    const frame = () => fake.playerFrame(p);
    const state = (info) => frame().evaluate((n) => {
      try { window.parent.postMessage(JSON.stringify({ event: 'onStateChange', info: n }), '*'); } catch (e) {}
    }, info);
    const volumes = async () => (await fake.commands(p)).filter((c) => c.func === 'setVolume').map((c) => c.args[0]);

    await state(2);
    await p.waitForTimeout(200);
    const before = (await volumes()).length;
    await state(1);

    await p.clock.runFor(800);
    const quarter = (await volumes()).slice(before);
    /* Round 16758 (lane w17): the first level after play must be near silence - the fade's own promise is that the sound
       starts there. Measured before this line existed: with the app's opening setVolume(0) deleted the guard still passed,
       because the first step of the rise (5) is already below the 20 the last assertion looks for. */
    assert.ok(quarter.slice(0, 3).indexOf(0) >= 0, 'the fade reaches silence as it starts, which is where it begins (' + JSON.stringify(quarter.slice(0, 4)) + ')');
    const atQuarter = quarter[quarter.length - 1];
    assert.ok(atQuarter > 5 && atQuarter < 40, 'about a second in, it is a fraction of the volume, not all of it (' + atQuarter + ')');

    await p.clock.runFor(1000);
    const half = (await volumes()).slice(before);
    const atHalf = half[half.length - 1];
    assert.ok(atHalf > atQuarter && atHalf < 75, 'two seconds in it is further up and still short of the volume (' + atHalf + ')');

    await p.clock.runFor(2500);
    const done = (await volumes()).slice(before);
    assert.equal(done[done.length - 1], 100, 'and at four seconds the sound is back to the volume it names (' + done[done.length - 1] + ')');
    assert.ok(Math.min.apply(null, done) <= 20, 'and the fade passed through near silence on the way, which is what makes it a fade (' + Math.min.apply(null, done) + ')');
    assert.ok(done.length >= 12, 'the sound rose in steps rather than jumping (' + done.length + ' steps)');

    console.log('PASS the fade in lasts the four seconds it names, rising in steps from silence to the volume');
  });
})();
