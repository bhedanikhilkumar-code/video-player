// Run with: node tests/round12507-lane13-the-card-does-not-offer-a-next-with-nothing-queued.browser.cjs
//
// Round 12507 (lane 13): the lock-screen card does not draw next and previous when the queue has nowhere to go.
//
// Measured with one link playing and nothing queued: the card registered previoustrack and nexttrack anyway, and the page
// chips they press answer on a line inside the library card - "The queue is empty." - which nobody looking at a lock
// screen can see. The local file path already registers its two track actions only while it can step (round 443's
// syncLocalTrackActions443); the link path registered them unconditionally.
const assert = require('node:assert/strict');
const fake = require('./fake-saved-video.cjs');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.addInitScript(() => {
    window.__acts = {};
    const s = navigator.mediaSession;
    if (s && s.setActionHandler) {
      const orig = s.setActionHandler.bind(s);
      s.setActionHandler = (a, h) => { window.__acts[a] = h ? 'on' : 'off'; return orig(a, h); };
    }
  });
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await fake({ p, duration: 60, start: 0, id: 'dQw4w9WgXcQ' });
  await p.waitForTimeout(2500);

  const state = await p.evaluate(() => ({
    card: navigator.mediaSession.metadata && navigator.mediaSession.metadata.title,
    acts: Object.assign({}, window.__acts)
  }));
  assert.equal(state.card, 'fixture video', 'premise: the link is the card on the lock screen');
  assert.equal(state.acts.play, 'on', 'the card still offers play');
  assert.equal(state.acts.pause, 'on', 'and pause');
  assert.equal(state.acts.seekto, 'on', 'and the scrubber');
  assert.notEqual(state.acts.nexttrack, 'on', 'but not a next with nothing queued: ' + JSON.stringify(state.acts));
  assert.notEqual(state.acts.previoustrack, 'on', 'and not a previous either: ' + JSON.stringify(state.acts));

  assert.deepEqual(errors, []);
  console.log('PASS with nothing queued the card offers play, pause and seek, and no next or previous.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
