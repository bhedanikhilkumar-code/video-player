// Run with: node tests/round9878-lane13-pressing-play-stops-the-up-next-countdown.browser.cjs
//
// Round 9878 (lane 13): pressing play during the up-next countdown keeps the video the person restarted.
//
// When a link ends and a queue has a next row, the page shows an up-next bar and counts down (5 s by default) before it
// plays the next video. Nothing in that countdown asks whether the person has since started watching THIS video again:
// measured, with a five second video and a two row queue, the countdown read "Next in 3s" one moment after the play chip
// was pressed and the card had gone back to "playing", and six seconds later the page had replaced the restarted video
// with the next row. Pressing play is the plainest way a person says "I am watching this one".
//
// The stub player is the round 9886 one with its clock stopped at a five second duration, so the end is real for the app.
const assert = require('node:assert/strict');
const stub = require('./yt-stub9886.cjs');

const OLD = "setInterval(function () { t += 1; post({ event: 'infoDelivery', info: { currentTime: t, duration: dur, playerState: 1 } }); }, 1000);";
const NEW = "var iv = setInterval(function () { t += 1; if (t >= dur) { clearInterval(iv); post({ event: 'infoDelivery', info: { currentTime: dur, duration: dur, playerState: 0 } }); post({ event: 'onStateChange', info: 0 }); return; } post({ event: 'infoDelivery', info: { currentTime: t, duration: dur, playerState: 1 } }); }, 1000);";

function shortStub(id, title) {
  const h = stub.HTML.replace('dur = 600', 'dur = 5').replace(OLD, NEW)
    .split("'dQw4w9WgXcQ'").join(JSON.stringify(id)).split("'Stub video'").join(JSON.stringify(title));
  if (h.indexOf('if (t >= dur)') < 0) throw new Error('the stub no longer carries the clock this test stops');
  return h;
}

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  const A = 'aaaaaaaaaaa', B = 'bbbbbbbbbbb';
  const route = (r) => {
    const u = r.request().url();
    const isB = u.indexOf(B) >= 0;
    r.fulfill({ status: 200, contentType: 'text/html', body: shortStub(isB ? B : A, isB ? 'Video B' : 'Video A') });
  };
  await c.route('https://www.youtube.com/**', route);
  await c.route('https://www.youtube-nocookie.com/**', route);
  await boot();
  await p.evaluate(([a, b]) => {
    document.getElementById('linkInput').value = 'https://youtu.be/' + a + ' https://youtu.be/' + b;
    document.getElementById('queueBtn').click();
  }, [A, B]);

  const card = () => p.evaluate(() => { const m = navigator.mediaSession.metadata; return m ? m.title : null; });
  const bar = () => p.evaluate(() => { const b = document.getElementById('upnextBar'); return b ? b.hidden : null; });

  // the first video ends and the countdown starts
  await p.waitForTimeout(6500);
  assert.equal(await card(), 'Video A', 'the first video is the one on the card');
  assert.equal(await bar(), false, 'the up-next countdown is showing');

  // the person presses play to watch this one again
  await p.evaluate(() => document.getElementById('playBtn').click());
  await p.waitForTimeout(600);
  assert.equal(await p.evaluate(() => navigator.mediaSession.playbackState), 'playing', 'the video is playing again');
  assert.equal(await bar(), true, 'and the countdown is gone');

  // and it stays: the restarted video is not replaced when the old countdown would have expired
  await p.waitForTimeout(6000);
  assert.equal(await card(), 'Video A', 'the video the person restarted is still the one playing');

  assert.deepEqual(errors, []);
  console.log('PASS pressing play during the up-next countdown cancels it, and the restarted video keeps playing.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
