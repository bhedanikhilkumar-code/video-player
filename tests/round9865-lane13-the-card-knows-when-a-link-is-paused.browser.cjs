// Run with: node tests/round9865-lane13-the-card-knows-when-a-link-is-paused.browser.cjs
//
// Round 9865 (lane 13): the lock screen knows whether a link video is playing or paused.
//
// navigator.mediaSession.playbackState is what the OS reads to choose between the play and pause affordance on the
// media card, and it also decides whether the position it is given is running or held. A local file sets it ("playing"
// when it claims the session). A link never set it: measured with the stub player mounted, playbackState read "none"
// while the video was playing, "none" after pausing it from the card and "none" after playing it again, so the card
// could not tell the two states apart even though the app's own chip could.
//
// The stub player reports its state and the app's chip follows it, so what is measured is the app's own transport.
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
  const state = () => p.evaluate(() => navigator.mediaSession.playbackState);
  const chip = () => p.evaluate(() => (document.getElementById('playBtn') || {}).textContent || '');
  const call = (n) => p.evaluate((x) => { const h = window.__msH[x]; if (typeof h !== 'function') throw new Error('no ' + x); h(); }, n);

  await stub.mount(p, c, 'dQw4w9WgXcQ');
  await p.waitForTimeout(3000);
  assert.match(await chip(), /Pause/, 'the link is playing');
  assert.equal(await state(), 'playing', 'and the card is told so');

  await call('pause');
  await p.waitForTimeout(1200);
  assert.match(await chip(), /Play/, 'the link is paused');
  assert.equal(await state(), 'paused', 'and the card is told that too');

  await call('play');
  await p.waitForTimeout(1200);
  assert.equal(await state(), 'playing', 'and playing again says so');

  await p.evaluate(() => document.dispatchEvent(new Event('vp-local-playing')));
  await p.waitForTimeout(400);
  assert.equal(await state(), 'none', 'a local file takes the card and the link stops claiming a state');

  assert.deepEqual(errors, []);
  console.log('PASS the card is told when a link plays, pauses and plays again, and a local file takes the state over.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
