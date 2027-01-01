// Round 13364 (w11): the after-finishing rating card is on screen for about 0.4 s whenever autoplay is on, which is the
// default. The card's own comment promises it "offers the five stars for a few seconds"; the app's autoplay starts the next
// video the instant this one ends, that start calls the shared player-state hook with st === 1, and the hook removed the
// card. Measured on the base (a9eb83d3, app-1.aea366d5aa): the card appears at the end and is gone 390 ms later while the
// next video plays, so nobody with default settings can reach a star.
// After the fix the card keeps its own life (Not now, or 20 s) through the app's own advance, still disappears when the
// video it rates starts playing again, and names the video it rates so a tap cannot be read as a rating for the video now
// playing. Measured with this guard: at 1.2 s after the advance the card is still up and says "Fav one", a tap on the
// fourth star writes {"dQw4w9WgXcQ":4} and nothing for the video that is playing, and "Not now" still dismisses it.
// GUARD-BUDGET: 90 s
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round13364-the-rate-card-survives-autoplay.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

const SEED = () => {
  localStorage.clear();
  localStorage.setItem('vp-library.v1', JSON.stringify({
    queue: [{ id: 'dQw4w9WgXcQ', title: 'Fav one' }, { id: 'aqz-KE-bpKQ', title: 'Next one' }],
    favs: [{ id: 'dQw4w9WgXcQ', title: 'Fav one' }], hist: [], later: [], qcur: 0,
  }));
  const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
  pr.upnextSecs = 0; pr.autoCont = true;
  localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
};

(async () => {
  await harness(async ({ p }) => {
    const bootWithFavourite = async () => {
      await p.evaluate(SEED);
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
    };
    const endTheVideo = async () => {
      const f = fake.playerFrame(p);
      await f.evaluate(() => { try { window.parent.postMessage(JSON.stringify({ event: 'onStateChange', info: 0 }), '*'); } catch (e) {} });
    };
    const card = () => p.evaluate(() => {
      const c = document.querySelector('.rate-after281');
      return c ? { text: c.textContent.replace(/\s+/g, ' ').trim(), name: (c.querySelector('.rate-after-v') || {}).textContent || '' } : null;
    });

    await bootWithFavourite();
    await endTheVideo();
    // The app's own advance: autoplay builds the next video's player. Without it there is no defect to measure.
    const advance = () => p.waitForFunction(() => [...document.querySelectorAll('iframe')].some((f) => /aqz-KE-bpKQ/.test(f.src)), null, { timeout: 10000 });
    await advance();
    await p.waitForTimeout(1200);
    const shown = await card();
    assert.ok(shown,
      'the rating card is still up 1.2 s after autoplay moved to the next video - on the base it is removed about 0.4 s '
      + 'after it appears, so the stars the card offers can never be tapped with the default settings');
    assert.ok(shown.name && shown.name.trim().length > 0,
      'the card names the video it rates, so a tap while the next video plays is not ambiguous: ' + JSON.stringify(shown.name));
    assert.ok(!/Next one/.test(shown.name),
      'the name is the finished video, not the one now playing: ' + JSON.stringify(shown.name));

    const star = await p.$('.rate-after281 .rate-star:nth-of-type(4)');
    assert.ok(star, 'the card offers its five stars');
    await star.click();
    await p.waitForTimeout(400);
    const store = JSON.parse(await p.evaluate(() => localStorage.getItem('vp-rate.v1') || '{}'));
    assert.equal(store['dQw4w9WgXcQ'], 4, 'the tap rated the video that finished: ' + JSON.stringify(store));
    assert.equal(store['aqz-KE-bpKQ'], undefined, 'the tap did not rate the video now playing: ' + JSON.stringify(store));
    assert.equal(await card(), null, 'the card goes once it has been used');

    // "Not now" still dismisses a card that outlived its video.
    await bootWithFavourite();
    await endTheVideo();
    await advance();
    await p.waitForTimeout(1200);
    assert.ok(await card(), 'the card is up again for the same case');
    const skip = await p.$('.rate-after281 .rate-after-skip');
    assert.ok(skip, 'the card carries its Not now chip');
    await skip.click();
    await p.waitForTimeout(300);
    assert.equal(await card(), null, '"Not now" still dismisses the card');
  });
  console.log('round13364: the after-finishing rating card survives the app\'s own autoplay and names the video it rates');
})().catch((e) => { console.error('round13364 FAIL: ' + (e && e.message)); process.exit(1); });
