// Run with: node tests/round9872-lane13-the-card-says-the-same-at-the-end.browser.cjs
//
// Round 9872 (lane 13): the card says the same thing when a link ends as when a file ends.
//
// Round 9869 wrote the convention down: the card keeps the name while there is a source, and its state says whether
// anything is playing - "paused" for something still loaded and stopped, "none" for something that has finished. A file
// that reaches its end reads "none". A link that reaches its end read "paused", because the only thing telling the card
// about a link was the playing/not-playing line, and at the end that line is false - so the card could not tell a
// finished link from one the person had paused.
//
// The stub player here is the round 9886 one with its clock stopped at a five second duration, so the end is real for
// the app: it posts playerState 0 and onStateChange 0 the way the player does. Until this round the stub could not end
// a video, which is why round 9870 recorded the link's ended row as unmeasurable.
const assert = require('node:assert/strict');
const stub = require('./yt-stub9886.cjs');

const OLD = "setInterval(function () { t += 1; post({ event: 'infoDelivery', info: { currentTime: t, duration: dur, playerState: 1 } }); }, 1000);";
const NEW = "var iv = setInterval(function () { t += 1; if (t >= dur) { clearInterval(iv); post({ event: 'infoDelivery', info: { currentTime: dur, duration: dur, playerState: 0 } }); post({ event: 'onStateChange', info: 0 }); return; } post({ event: 'infoDelivery', info: { currentTime: t, duration: dur, playerState: 1 } }); }, 1000);";

function shortStub() {
  const h = stub.HTML.replace('dur = 600', 'dur = 5').replace(OLD, NEW);
  if (h === stub.HTML || h.indexOf('if (t >= dur)') < 0) throw new Error('the stub no longer carries the clock this test stops');
  return h;
}

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  const body = shortStub();
  await c.route('https://www.youtube.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body }));
  await c.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body }));
  await boot();
  await p.evaluate(() => {
    document.getElementById('linkInput').value = 'https://youtu.be/dQw4w9WgXcQ';
    document.getElementById('loadBtn').click();
  });
  const card = () => p.evaluate(() => { const m = navigator.mediaSession.metadata; return m ? m.title : null; });
  const state = () => p.evaluate(() => navigator.mediaSession.playbackState);
  const chip = () => p.evaluate(() => (document.getElementById('playBtn') || {}).textContent || '');

  await p.waitForTimeout(2500);
  assert.equal(await card(), 'Stub video', 'the link is on the card');
  assert.equal(await state(), 'playing', 'and it says it is playing');

  await p.waitForTimeout(4500);
  assert.match(await chip(), /Play/, 'the link reached its end');
  assert.equal(await card(), 'Stub video', 'the name stays, because there is still a video loaded');
  assert.equal(await state(), 'none', 'and the card says it has finished, the way it does for a file');

  // playing it again from the card puts the state back (waited for, not sampled once: a replay has to start)
  await p.evaluate(() => document.getElementById('playBtn').click());
  await p.waitForFunction(() => navigator.mediaSession.playbackState === 'playing', null, { timeout: 8000 }).catch((e) => { throw new Error('round9872: the card never went back to playing, so the state read below is not the replay this guard measures: ' + e.message); });
  assert.equal(await state(), 'playing', 'playing it again says so');

  assert.deepEqual(errors, []);
  console.log('PASS a link that ends reads "none" on the card, the same as a file that ends, and playing it again reads "playing".');
}).catch((e) => { console.error(e); process.exitCode = 1; });
