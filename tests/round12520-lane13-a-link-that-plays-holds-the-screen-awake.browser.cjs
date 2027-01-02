// Run with: node tests/round12520-lane13-a-link-that-plays-holds-the-screen-awake.browser.cjs
//
// Round 12520 (lane 13): "Keep screen awake" holds the screen for a link, and lets go when it is switched off.
//
// The promise is the setting's own words: "Stops the screen from dimming while a video plays" and "On by default, never on
// a paused video". Its rule is one line of index.html - on && !document.hidden && playing() - and playing() counts a link
// through window.__vpIsPlaying(). Until round 12515 the shared fake reported playerState 1 with the time frozen, so the app
// never believed a link was playing and this half of the promise could not be measured at all: every guard on it drove a
// local file. Measured now with a link loaded through the fake: the lock is requested while it plays, released when the
// setting is switched off, and requested again when it is switched back on.
//
// What this guard cannot see, said here rather than implied: the fake reports playerState 1 and a moving time whatever the
// app sends it, so "never on a paused video" stays unmeasurable for a link - a pause through the card or the page does not
// make the fake report a stopped player. The local file half of that sentence is round 446's.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

const fake = require('./fake-player-iframe.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.addInitScript(() => {
    window.__wakes = [];
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: {
      request() {
        window.__wakes.push('req');
        return Promise.resolve({
          released: false,
          addEventListener() {},
          release() { window.__wakes.push('rel'); return Promise.resolve(); }
        });
      }
    } });
  });
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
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
  await p.waitForTimeout(4000);

  const playing = await p.evaluate(() => !!(window.__vpIsPlaying && window.__vpIsPlaying()));
  assert.equal(playing, true, 'premise: the app knows the link is playing');
  const woke = await p.evaluate(() => window.__wakes.slice());
  assert.ok(woke.includes('req'), 'a link that plays holds the screen awake: ' + JSON.stringify(woke));

  const chip = (label) => p.evaluate((l) => {
    const b = [...document.querySelectorAll('#awkChips button')].find((x) => x.textContent.trim() === l);
    if (!b) return false;
    b.click();
    return true;
  }, label);

  assert.equal(await chip('Off'), true, 'the setting offers Off');
  await p.waitForTimeout(1200);
  const afterOff = await p.evaluate(() => window.__wakes.slice());
  assert.equal(afterOff.filter((x) => x === 'rel').length, 1, 'switching it off lets the screen go: ' + JSON.stringify(afterOff));

  assert.equal(await chip('On'), true, 'and On');
  await p.waitForTimeout(1200);
  const afterOn = await p.evaluate(() => window.__wakes.slice());
  assert.equal(afterOn.filter((x) => x === 'req').length, 2, 'switching it back on holds it again, once: ' + JSON.stringify(afterOn));

  console.log('PASS a playing link holds the screen awake, lets go when the setting is off, and takes it again when it is on.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
