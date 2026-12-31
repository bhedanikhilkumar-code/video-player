// Round 10761 (w12): "+10 min" during the fade leaves the video faded - quiet for the ten minutes it just gave you.
//
// With "Fade the sound out in the last minute" on, the sleep tick lowers the volume as the end approaches and remembers the
// level it started from, so the fire can put it back. "+10 min" moves the end ten minutes out and repaints the countdown,
// but nothing gives the volume back: the fade branch stops running because the end is no longer inside the fade window, and
// the level it faded from stays forgotten until the timer finally fires. So the person who decides, as the picture dims,
// to stay up another ten minutes gets ten minutes of near silence and has to find the volume slider to fix it.
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p }) => {
    const origin = new URL(p.url()).origin;
    await fake.install(p);
    await p.evaluate(() => {
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', volume: 80 }));
      localStorage.setItem('vp-sleep-fade.v1', '1');
      localStorage.setItem('vp-sleep-fadelen.v1', '60');
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(500);

    // a video playing, which is what the fade reaches
    await p.evaluate(() => {
      const inp = document.querySelector('#url, #linkInput, input[type="url"]');
      inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
    await p.waitForFunction(() => window.__vpIsPlaying && window.__vpIsPlaying(), null, { timeout: 20000 });
    await p.waitForTimeout(400);

    // a two minute timer, then the clock steps to half a minute before its end: the last minute, where the fade lives
    await p.locator('#ctl-sleep').evaluate((e) => { e.open = true; });
    await p.locator('#sleepMinutes').fill('2');
    await p.locator('#sleepStart').click();
    await p.waitForTimeout(400);
    const volume = () => p.evaluate(() => Number(document.getElementById('vol').value));
    assert.equal(await volume(), 80, 'the volume is where the person left it before the fade');

    await p.evaluate(() => { const real = Date.now.bind(Date); Date.now = () => real() + 90000; });
    let faded = 80;
    for (let i = 0; i < 12; i++) {
      await p.waitForTimeout(400);
      faded = await volume();
      if (faded < 80) break;
    }
    assert.ok(faded < 80, 'inside the last minute the sound fades, which is what the switch promises: ' + faded);

    // and the person decides to stay up ten more minutes
    await p.locator('#sleepExtend').click();
    await p.waitForTimeout(700);
    const after = await volume();
    const label = await p.evaluate(() => ((document.getElementById('sleepLabel') || {}).textContent || '').trim());
    assert.match(label, /^Pauses in (9:\d\d|10:\d\d)/, 'the timer really did move ten minutes out: ' + JSON.stringify(label));
    assert.equal(after, 80, 'and the sound comes back to the level the person set, instead of staying faded for the ten minutes they just asked for: ' + after);

    console.log('PASS: "+10 min" inside the fade gives the sound back to the level the person set, along with the ten minutes.');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; });
