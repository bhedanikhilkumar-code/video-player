// A stub YouTube player for the round538 harness. Round 9886 (lane 16, screen-reader semantics).
//
// Why this exists: the harness aborts every request that leaves the page's own origin, so the real player never arrives
// and nothing can measure the app in the state most visitors are in. The app talks to its iframe only by postMessage and
// listens for three events - onReady, infoDelivery (currentTime, duration, playerState) and onStateChange - so a stub
// page at the youtube origin mounts the player.
//
// Two things that cost time, both measured on 2026-12-16:
//   1. The iframe's origin is https://www.youtube-nocookie.com, NOT youtube.com. A route for youtube.com alone leaves
//      the frame aborted and the app sits at "0:00 / 0:00" with no error anywhere - it looks like a broken test.
//   2. The stub must send initialDelivery carrying a duration before the app believes a length. onReady alone is not
//      enough: the controls mount but the clock stays 0:00 / 0:00.
//
// Usage, inside a round538-harness test:
//   const stub = require('./yt-stub9886.cjs');
//   require('./round538-harness.cjs')(async ({ p, c, boot }) => {
//     await boot();
//     await stub.mount(p, c, 'dQw4w9WgXcQ');          // routes both origins, then loads the id in the app
//     await p.waitForTimeout(3000);
//     // the player is mounted, playing from 0:00, with a ten-minute length
//   });
//
// What the stub reports: a video of `duration` seconds, playing, whose clock advances one second per second, and the
// videoData for the title/channel the app learns from infoDelivery. It answers playVideo and pauseVideo commands. It
// does not answer anything else the real player does - no ads, no live streams, no chapters, no SponsorBlock - so a
// test built on it proves what the app's own controls and lines do, never what YouTube does.

const HTML = `<!doctype html><meta charset="utf-8"><title>stub player</title><script>
  // Round 14223 (w29): the app puts the moment it should open at in this address (?start=90), the way the real player is
  // asked. The stub read no address at all, so every "opens at 0:05" claim answered 0 here and looked broken.
  var startParam = Number(new URLSearchParams(location.search).get('start'));
  var t = isFinite(startParam) && startParam > 0 ? startParam : 0, dur = 600;
  function post(m) { parent.postMessage(JSON.stringify(m), '*'); }
  window.addEventListener('message', function (e) {
    var d; try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (x) { return; }
    if (!d || typeof d !== 'object') return;
    if (d.event === 'listening') {
      post({ event: 'onReady' });
      post({ event: 'initialDelivery', info: { currentTime: t, duration: dur, playerState: 1, videoData: { video_id: 'dQw4w9WgXcQ', title: 'Stub video', author: 'Stub channel' } } });
    }
    if (d.event === 'command' && d.func === 'playVideo') post({ event: 'onStateChange', info: 1 });
    if (d.event === 'command' && d.func === 'pauseVideo') post({ event: 'onStateChange', info: 2 });
    if (d.event === 'command' && d.func === 'seekTo' && d.args && typeof d.args[0] === 'number') { t = d.args[0]; post({ event: 'infoDelivery', info: { currentTime: t, duration: dur, playerState: 1 } }); }
  });
  setInterval(function () { t += 1; post({ event: 'infoDelivery', info: { currentTime: t, duration: dur, playerState: 1 } }); }, 1000);
  setTimeout(function () { post({ event: 'onReady' }); post({ event: 'initialDelivery', info: { currentTime: 0, duration: dur, playerState: 1 } }); post({ event: 'onStateChange', info: 1 }); }, 400);
</script>`;

// Route both origins the app can build its embed against, then load `id` the way a person does.
async function mount(p, c, id) {
  const body = HTML;
  await c.route('https://www.youtube.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body }));
  await c.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body }));
  const vid = id || 'dQw4w9WgXcQ';
  await p.evaluate((v) => {
    const li = document.getElementById('linkInput'), lb = document.getElementById('loadBtn');
    if (li && lb) { li.value = 'https://youtu.be/' + v; lb.click(); }
  }, vid);
}

module.exports = { HTML, mount };
