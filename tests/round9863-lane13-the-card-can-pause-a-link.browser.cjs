// Run with: node tests/round9863-lane13-the-card-can-pause-a-link.browser.cjs
//
// Round 9863 (lane 13): the lock screen's play and pause reach a link video.
//
// A local file claims the whole media session - play, pause, next, previous, seek - and a link video claimed only the
// name: the card showed the title, the channel and the artwork and registered no action at all, so the pause button
// the OS drew next to it did nothing. Measured before this round, with the stub player mounted and setActionHandler
// recorded: the only calls were seven setActionHandler(name, null) at boot, and no 'play' or 'pause' handler existed.
//
// The stub player answers playVideo and pauseVideo by reporting a new player state, and the app's own play chip follows
// that state, so what is measured here is the app's own controls reacting to the card's buttons - not YouTube.
const assert = require('node:assert/strict');
const stub = require('./yt-stub9886.cjs');

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await p.addInitScript(() => {
    window.__msH = {};
    const ms = navigator.mediaSession;
    const sah = ms.setActionHandler.bind(ms);
    ms.setActionHandler = (a, h) => { window.__msH[a] = h || null; try { return sah(a, h); } catch (e) {} };
  });
  await boot();
  const chip = () => p.evaluate(() => (document.getElementById('playBtn') || {}).textContent || '');
  const has = (name) => p.evaluate((n) => typeof window.__msH[n] === 'function', name);
  const call = (name) => p.evaluate((n) => { const h = window.__msH[n]; if (typeof h !== 'function') throw new Error('no ' + n + ' handler'); h(); }, name);

  await stub.mount(p, c, 'dQw4w9WgXcQ');
  await p.waitForTimeout(3000);
  assert.match(await chip(), /Pause/, 'the link is playing');

  assert.equal(await has('pause'), true, 'the card carries a pause button for a link video');
  await call('pause');
  await p.waitForTimeout(1200);
  assert.match(await chip(), /Play/, 'the card\'s pause reached the player');

  assert.equal(await has('play'), true, 'the card carries a play button for a link video');
  await call('play');
  await p.waitForTimeout(1200);
  assert.match(await chip(), /Pause/, 'the card\'s play reached the player');

  // a local file takes the session over: the link's buttons must go with it, or the card offers two players
  await p.evaluate(() => document.dispatchEvent(new Event('vp-local-playing')));
  await p.waitForTimeout(400);
  assert.equal(await has('pause'), false, 'a local file takes the card\'s pause button off the link');

  assert.deepEqual(errors, []);
  console.log('PASS the card\'s play and pause reach a link video, and a local file takes them over.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
