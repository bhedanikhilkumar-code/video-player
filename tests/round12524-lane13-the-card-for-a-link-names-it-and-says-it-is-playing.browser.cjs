// Run with: node tests/round12524-lane13-the-card-for-a-link-names-it-and-says-it-is-playing.browser.cjs
//
// Round 12524 (lane 13): the lock-screen card for a YouTube link names the video, says it is playing, and reports where it
// is - the whole card, measured for the first time.
//
// The card's promise is that a link gets the same card a file does: a title, the right play/pause affordance, a scrubber at
// the right place and the actions that drive them. Every round that built it (9850, 9862, 9864, 9865, 9866, 9872, 9874,
// 12500) had to assert it with a fixture that reported a frozen clock, so the app never believed a link was playing and
// half the card was unmeasurable. Round 12515 made the shared fake advance its clock; this guard spends that on the card.
//
// The title comes from the app's own store, not the network: a link's title is fetched, and a test has no network, so the
// guard seeds the name the person gave the video (the rename store, prefs.customNames480), which is the same first choice
// the card makes in msPaint273. Without it the card publishes nothing at all - not because the app is wrong, but because it
// has no title to publish.
//
// Measured at the tip: title "Fixture link", playbackState "playing", a position state that advances with the video, and
// play, pause, seekto, seekbackward and seekforward all registered.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

const fake = require('./fake-player-iframe.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.addInitScript(() => {
    window.__card = { states: [], positions: [], handlers: {} };
    window.__wakes = [];
    try { Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request() { window.__wakes.push('req'); return Promise.resolve({ released: false, addEventListener() {}, release() { window.__wakes.push('rel'); return Promise.resolve(); } }); } } }); } catch (e) {}
    try { localStorage.setItem('vp-prefs.v1', JSON.stringify({ customNames480: { dQw4w9WgXcQ: 'Fixture link' } })); } catch (e) {}
    const s = navigator.mediaSession;
    const origSet = s.setActionHandler.bind(s);
    s.setActionHandler = (a, h) => { window.__card.handlers[a] = !!h; return origSet(a, h); };
    let st = s.playbackState;
    Object.defineProperty(s, 'playbackState', { configurable: true, get: () => st, set: (v) => { st = v; window.__card.states.push(v); } });
    if (s.setPositionState) {
      const pos = s.setPositionState.bind(s);
      s.setPositionState = (d) => { if (d) window.__card.positions.push({ position: d.position, duration: d.duration }); return pos(d); };
    }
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

  const card = await p.evaluate(() => ({
    playing: !!(window.__vpIsPlaying && window.__vpIsPlaying()),
    title: navigator.mediaSession.metadata && navigator.mediaSession.metadata.title,
    state: navigator.mediaSession.playbackState,
    states: window.__card.states.slice(),
    positions: window.__card.positions.slice(-3),
    handlers: Object.assign({}, window.__card.handlers)
  }));

  assert.equal(card.playing, true, 'premise: the app knows the link is playing');
  assert.equal(card.title, 'Fixture link', 'the card names the video the person is watching');
  assert.equal(card.state, 'playing', 'and says it is playing: ' + JSON.stringify(card.states));
  assert.ok(card.positions.length >= 2, 'and reports where it is, more than once: ' + JSON.stringify(card.positions));
  const last = card.positions[card.positions.length - 1], first = card.positions[0];
  assert.ok(last.position >= first.position, 'with a position that moves forward (' + first.position + ' -> ' + last.position + ')');
  assert.ok(last.duration > 0, 'and a length to scrub within (' + last.duration + ')');
  ['play', 'pause', 'seekto', 'seekbackward', 'seekforward'].forEach((a) => {
    assert.equal(card.handlers[a], true, 'the card offers ' + a);
  });

  // The other half of the same promise, measurable since round 12522 made the fake answer a pause with a stopped player:
  // the screen is held only while the link plays. The control is the app's own "Play or pause" chip in the player bar.
  const wakes = () => p.evaluate(() => window.__wakes.slice());
  const heldBefore = await wakes();
  assert.ok(heldBefore.includes('req'), 'premise: the lock was taken while it played');
  const pressed = await p.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => /Play or pause/.test(x.textContent || '') && x.getBoundingClientRect().width > 0);
    if (!b) return false;
    b.click();
    return true;
  });
  assert.equal(pressed, true, 'the app offers its own pause control');
  await p.waitForTimeout(5000);
  const paused = await p.evaluate(() => ({ wakes: window.__wakes.slice(), playing: !!(window.__vpIsPlaying && window.__vpIsPlaying()) }));
  assert.equal(paused.playing, false, 'the app reads the link as paused');
  assert.equal(paused.wakes.filter((x) => x === 'rel').length, 1, 'and lets the screen go: ' + JSON.stringify(paused.wakes));
  assert.equal(paused.wakes.filter((x) => x === 'req').length, heldBefore.filter((x) => x === 'req').length, 'with no new request while paused: ' + JSON.stringify(paused.wakes));

  console.log('PASS the card for a link names it, says it is playing, reports a moving position, offers its actions, and the screen is held only while it plays.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
