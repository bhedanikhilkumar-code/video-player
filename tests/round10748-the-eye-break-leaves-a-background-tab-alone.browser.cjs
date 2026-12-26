// Round 10748 (w12): the eye break that interrupts a background tab for a rest nobody can see.
//
// The eye-rest tick counts a second for every tick while `playing || the local file is playing`, with no look at whether
// the tab is visible - and a YouTube video keeps playing in a background tab. So after 20 minutes of listening with the
// screen off, the app pauses the video for 20 seconds and puts up "Rest your eyes" in a tab nobody is looking at: the
// listening loses 20 seconds for a break it was never asked to take and could not have seen, then carries on. Its
// neighbour the break reminder already refuses to count a hidden tab (`if(!minutes||card||document.hidden)return`), so
// the two reminders disagree about the same question.
//
// Measured in both directions: with the tab in front the twentieth minute still opens the break, and with the tab in the
// background the same number of ticks opens nothing.
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p }) => {
    await fake.install(p);
    await p.evaluate(() => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', eyeRest: 20 })));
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

    const tick = (n, hidden) => p.evaluate(([count, h]) => {
      Object.defineProperty(Document.prototype, 'hidden', { get: () => h, configurable: true });
      for (let i = 0; i < count; i++) window.__vpEyeTick268();
      const o = document.getElementById('eyeOverlay268');
      return { open: !!(o && !o.hidden), playing: !!(window.__vpIsPlaying && window.__vpIsPlaying()) };
    }, [n, hidden]);

    // the tab in front: twenty minutes of playing opens the break, so the count itself still works
    const front = await tick(1200, false);
    assert.equal(front.open, true, 'with the tab in front twenty minutes of watching still opens the eye break');
    await p.evaluate(() => {
      const o = document.getElementById('eyeOverlay268');
      const b = o && o.querySelector('.eyeSkip268');
      if (b) b.click();
    });
    await p.waitForTimeout(500);

    // the same twenty minutes with the tab in the background
    const back = await tick(1200, true);
    assert.equal(back.open, false,
      'a background tab does not earn an eye break: the rest is for someone looking at the screen, and the card cannot be read there');
    assert.equal(back.playing, true, 'and the listening is not interrupted for it');

    console.log('PASS: the eye break opens for a tab in front and leaves a background tab alone.');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; });
