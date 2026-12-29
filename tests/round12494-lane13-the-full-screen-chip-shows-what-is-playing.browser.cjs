// Run with: node tests/round12494-lane13-the-full-screen-chip-shows-what-is-playing.browser.cjs
//
// Round 12494 (lane 13): the Full screen chip puts the file that is playing on the screen.
//
// Measured: a local video loaded and paused, then a link takes the player over (the card names the link, the local file
// is paused) - pressing the chip put #lpFullWrap full screen, the local player, while the app played the link, and the
// chip then read "Exit full screen" over a screen showing the wrong thing. 9882 already settled that this chip is the
// full-screen control rather than the local file's own: with nothing loaded and a link playing it full-screens the frame.
const assert = require('node:assert/strict');
const video = require('./round548-video-fixture.cjs');
const fake = require('./fake-saved-video.cjs');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  const screen = () => p.evaluate(() => {
    const fe = document.fullscreenElement, v = document.getElementById('lpVideo'), fb = document.getElementById('frameBox');
    return { fs: fe && fe.id, holdsVideo: !!(fe && fe.contains(v)), holdsFrame: !!(fe && fe.contains(fb)), chip: document.getElementById('lpFullBtn').textContent };
  });

  await p.locator('#lpFile').setInputFiles(video());
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; v.loop = true; return v.play().catch(() => {}); });
  await p.waitForTimeout(800);
  await p.evaluate(() => document.getElementById('lpFullBtn').click());
  await p.waitForTimeout(900);
  const own = await screen();
  assert.equal(own.fs, 'lpFullWrap', 'a playing local file goes full screen on its own surface: ' + own.fs);
  assert.equal(own.holdsVideo, true, 'with the picture on it');
  assert.equal(own.chip, 'Exit full screen', 'and the chip offers the way out: ' + own.chip);
  await p.evaluate(() => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); });
  await p.waitForTimeout(600);

  await p.evaluate(() => document.getElementById('lpVideo').pause());
  await fake({ p, duration: 60, start: 0, id: 'dQw4w9WgXcQ' });
  await p.waitForTimeout(2500);
  const replaced = await p.evaluate(() => ({
    card: navigator.mediaSession.metadata && navigator.mediaSession.metadata.title,
    localPaused: document.getElementById('lpVideo').paused
  }));
  assert.equal(replaced.card, 'fixture video', 'the link is what the app is playing: ' + replaced.card);
  assert.equal(replaced.localPaused, true, 'and the local file it replaced is paused');

  await p.evaluate(() => document.getElementById('lpFullBtn').click());
  await p.waitForTimeout(1200);
  const linked = await screen();
  assert.equal(linked.fs, 'frameBox', 'the chip shows the link that is playing, not the paused local file: ' + linked.fs);
  assert.equal(linked.holdsFrame, true, 'and the frame is inside that screen');
  assert.equal(linked.chip, 'Exit full screen', 'the chip offers the way out of what it opened: ' + linked.chip);

  assert.deepEqual(errors, []);
  console.log('PASS the Full screen chip shows the link that is playing, and still shows a playing local file.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
