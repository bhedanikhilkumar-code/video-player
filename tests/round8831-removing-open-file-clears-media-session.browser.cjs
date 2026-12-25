// Round 8831: removing the open file must release its lock-screen session; the local queue can still continue.
const assert = require('node:assert/strict');
const actions = ['play', 'pause', 'seekto', 'seekbackward', 'seekforward', 'nexttrack', 'previoustrack'];

require('./round445-harness.cjs')(async ({ p, c, boot, pick, files, errors }) => {
  await c.addInitScript(() => {
    window.mediaActions8831 = {};
    navigator.mediaSession.setActionHandler = (name, fn) => { window.mediaActions8831[name] = fn; };
  });
  await boot();
  await pick([files[0], files[1]]);
  await p.locator('#lpQueue button[data-file-index="0"]').click();
  await p.waitForFunction(() => navigator.mediaSession.metadata?.title === 'Opening.mp4');
  assert.equal(await p.evaluate(() => typeof window.mediaActions8831.nexttrack), 'function');

  await p.locator('#lpQueue button[data-file-remove="0"]').click();
  await p.waitForFunction(() => document.getElementById('lpVideo').hidden && document.getElementById('lpVideo').readyState === 0);
  const stopped = await p.evaluate(names => ({
    title: navigator.mediaSession.metadata?.title ?? null,
    state: navigator.mediaSession.playbackState,
    actions: names.filter(n => typeof window.mediaActions8831[n] === 'function'),
  }), actions);
  assert.deepEqual(await p.locator('#lpQueue .file-name').allTextContents(), ['Middle.mp4'], 'the remaining file is still in the queue');
  await p.locator('#lpNext').click();
  await p.waitForFunction(() => navigator.mediaSession.metadata?.title === 'Middle.mp4' && navigator.mediaSession.playbackState === 'playing');
  assert.deepEqual(errors, []);
  assert.deepEqual(stopped, { title: null, state: 'none', actions: [] }, 'the removed file no longer owns the OS playback session');
  console.log('PASS round 8831: removing the open file clears its OS session, and Next claims it for the remaining file');
});
