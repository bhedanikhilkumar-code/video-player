// Round 12515 (w16): the app decides it is playing from the player's own reports - playerState 1 AND a currentTime that
// moves. The fake reported playerState 1 with currentTime frozen at 0, so with a link loaded the app never considered
// itself playing: window.__vpIsPlaying() stayed false and every promise about what the device does while a link plays
// (the wake lock, auto-rotate) was unmeasurable. The fake now advances currentTime on an interval, which runs on
// Playwright's fake clock when a test installs one and on real time otherwise.
//
// Measured on the tip before this: __vpIsPlaying() false with a link loaded and the fake reporting playerState 1.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

const fake = require('./fake-player-iframe.cjs');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.waitForTimeout(1200);
  await fake.install(p);
  await p.evaluate(() => {
    const inp = document.querySelector('#url, #linkInput, input[type="url"]');
    inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
  await p.waitForFunction(() => [...document.querySelectorAll('iframe')].some((f) => /youtube/.test(f.src)), null, { timeout: 30000 });
  assert.ok(await fake.waitForCommand(p, 'setVolume', 15000), 'the app is talking to the player');

  const t1 = await fake.playerFrame(p).evaluate(() => window.__fakeState.time);
  await p.waitForTimeout(1200);
  const t2 = await fake.playerFrame(p).evaluate(() => window.__fakeState.time);
  assert.ok(t2 > t1, 'the fake advances the time it reports (' + t1 + ' -> ' + t2 + ')');

  const playing = await p.evaluate(() => (typeof window.__vpIsPlaying === 'function' ? window.__vpIsPlaying() : null));
  assert.equal(playing, true, 'and the app knows a link is playing (' + JSON.stringify(playing) + ')');
});
