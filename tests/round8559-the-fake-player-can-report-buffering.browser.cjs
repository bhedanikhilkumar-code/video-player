// Run with: node tests/round8559-the-fake-player-can-report-buffering.browser.cjs
//
// Round 8559 (worker 4, from main). The app's stall watch is keyed on the player's STATE NUMBER - state 3 is buffering - so a
// fake that can only freeze its reported time cannot arm it. The fake can report buffering now, and this guard proves the app
// receives it: the page's own play control flips to "Play" when the player says it is buffering and back when it says it is
// playing, and no test hook of mine is involved in that reading.
//
// What this does NOT prove, and the next round has to: that the watch fires. With the clock stepped 21 s past the arm and seven
// seconds of ticks, the watch did not reload in this harness. State 3 arrives (that is what this guard holds), the chip says
// "Stall watch: on", and the reload never came - so one of the watch's other gates (the app's ready flag, curId) was not what the
// harness had. Saying so here is the point: a guard that claimed the watch works would be false.
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

const playText = (p) => p.evaluate(() => (document.querySelector('#playBtn') || {}).textContent || null);

(async () => {
  await harness(async ({ p }) => {
    await fake.install(p);
    await p.evaluate(() => {
      const inp = document.querySelector('#url, #linkInput, input[type="url"]');
      if (!inp) throw new Error('no link input on the page');
      inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
    await p.waitForFunction(() => [...document.querySelectorAll('iframe')].some((f) => /youtube/.test(f.src)), null, { timeout: 30000 });
    assert.ok(await fake.waitForCommand(p, 'setVolume', 15000), 'the app sent a command, so the handshake works');

    await p.waitForTimeout(1200);
    const playing = await playText(p);
    assert.match(String(playing), /Pause/, 'the page shows the player as playing: ' + playing);

    await fake.buffering(p, true);
    await p.waitForTimeout(800);
    const buffering = await playText(p);
    assert.match(String(buffering), /Play/, 'the page shows the player as not playing when it says it is buffering: ' + buffering);

    await fake.buffering(p, false);
    await p.waitForTimeout(800);
    const back = await playText(p);
    assert.match(String(back), /Pause/, 'and back when it says it is playing again: ' + back);

    console.log('round8559: the fake player can report buffering, and the app reads it as the player not playing');
  });
})().catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
