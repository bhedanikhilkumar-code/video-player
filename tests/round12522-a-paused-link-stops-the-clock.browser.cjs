// Round 12522 (w16): 12515 made the shared fake advance currentTime so a link loaded through it counts as playing. The other
// half matters just as much: a paused link must stop that clock and the app must stop believing it is playing, or every
// promise about what the device does while a video plays - the wake lock, auto-rotate - cannot be measured for the paused
// case, which is the case where a device should let go.
//
// Measured here, through the app's own play/pause control: playing advances the reported time and __vpIsPlaying() is true;
// paused leaves the time where it was and the flag false; playing again advances it from there.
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
  await p.waitForTimeout(1500);

  const f = fake.playerFrame(p);
  const state = async () => ({
    time: await f.evaluate(() => window.__fakeState.time),
    playing: await p.evaluate(() => (typeof window.__vpIsPlaying === 'function' ? window.__vpIsPlaying() : null)),
  });

  const playing = await state();
  assert.equal(playing.playing, true, 'a link that is playing counts as playing (' + JSON.stringify(playing) + ')');

  await p.evaluate(() => { const b = document.getElementById('playBtn'); if (b) b.click(); });
  await p.waitForTimeout(1500);
  const paused = await state();
  assert.equal(paused.playing, false, 'pausing stops the app believing it is playing (' + JSON.stringify(paused) + ')');
  assert.equal(paused.time, playing.time, 'and the fake stops advancing its clock while paused (' + playing.time + ' -> ' + paused.time + ')');

  await p.evaluate(() => { const b = document.getElementById('playBtn'); if (b) b.click(); });
  await p.waitForTimeout(1500);
  const resumed = await state();
  assert.equal(resumed.playing, true, 'playing again counts as playing (' + JSON.stringify(resumed) + ')');
  assert.ok(resumed.time > paused.time, 'and the clock moves again from where it stopped (' + paused.time + ' -> ' + resumed.time + ')');
});
